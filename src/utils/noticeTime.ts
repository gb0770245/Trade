import type { NoticeItem } from '../types';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Resolves the authoritative epoch timestamp (ms) for a NoticeItem.
 * Priority:
 *  1. `notice.createdAt` (ISO string or epoch ms)
 *  2. Numeric timestamp embedded in `notice.id` (e.g. `notice-1765203123456`)
 *  3. Valid parseable `notice.date` (ISO / YYYY-MM-DD / standard date string)
 *  4. Fallback to `fallbackMs` (current time) so fake/stale dates never appear
 */
export function resolveNoticeTimestampMs(notice: Pick<NoticeItem, 'id' | 'date' | 'createdAt'>, fallbackMs = Date.now()): number {
  if (notice.createdAt !== undefined && notice.createdAt !== null && notice.createdAt !== '') {
    if (typeof notice.createdAt === 'number' && Number.isFinite(notice.createdAt) && notice.createdAt > 0) {
      return notice.createdAt;
    }
    const parsed = Date.parse(String(notice.createdAt));
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }

  // Extract epoch ms from auto-generated IDs like "notice-1765203123456"
  const idMatch = String(notice.id || '').match(/(\d{13})/);
  if (idMatch) {
    const idMs = Number(idMatch[1]);
    if (Number.isFinite(idMs) && idMs > 1600000000000) {
      return idMs;
    }
  }

  // Only parse notice.date if it looks like a real full date (with a 4-digit year)
  const rawDate = String(notice.date || '').trim();
  if (rawDate && /\b20\d{2}\b/.test(rawDate)) {
    const parsedDate = Date.parse(rawDate);
    if (Number.isFinite(parsedDate) && parsedDate > 0) {
      return parsedDate;
    }
  }

  return fallbackMs;
}

/**
 * Formats an exact date/time like "08 Dec 2026, 07:32 PM" in user's local timezone.
 */
export function formatExactDateTime(ms: number): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';

  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTH_SHORT[d.getMonth()] || '';
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;

  return `${day} ${month} ${year}, ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

/**
 * Formats a live clock string with seconds like "08 Dec 2026 • 07:32:15 PM".
 */
export function formatLiveClock(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTH_SHORT[d.getMonth()] || '';
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;

  return `${day} ${month} ${year} • ${String(hours).padStart(2, '0')}:${minutes}:${seconds} ${ampm}`;
}

/**
 * Formats a notice timestamp with both real-time relative status and exact date/time.
 */
export function formatRealTimeNoticeDate(
  notice: Pick<NoticeItem, 'id' | 'date' | 'createdAt'>,
  nowMs: number = Date.now()
): { primary: string; relative: string; exact: string; timestampMs: number } {
  const ts = resolveNoticeTimestampMs(notice, nowMs);
  const exact = formatExactDateTime(ts);
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));

  let relative = '';
  if (diffSec < 45) {
    relative = 'Just now';
  } else if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    relative = `${mins} min${mins === 1 ? '' : 's'} ago`;
  } else if (diffSec < 86400) {
    const hrs = Math.floor(diffSec / 3600);
    relative = `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
  } else {
    const days = Math.floor(diffSec / 86400);
    if (days === 1) relative = 'Yesterday';
    else if (days < 7) relative = `${days} days ago`;
    else relative = '';
  }

  return {
    primary: relative ? `${exact} · ${relative}` : exact,
    relative,
    exact,
    timestampMs: ts,
  };
}

/**
 * Normalizes a NoticeItem's media attachments list (supporting both `attachments` array and legacy single `mediaUrl`).
 */
export function getNoticeMediaList(notice: NoticeItem): Array<{
  id: string;
  type: 'image' | 'video';
  url: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
}> {
  const list: Array<{
    id: string;
    type: 'image' | 'video';
    url: string;
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
  }> = [];

  if (Array.isArray(notice.attachments)) {
    for (const att of notice.attachments) {
      if (att && typeof att.url === 'string' && att.url.trim()) {
        list.push({
          id: att.id || `media-${list.length}`,
          type: att.type === 'video' ? 'video' : 'image',
          url: att.url.trim(),
          fileName: att.fileName,
          mimeType: att.mimeType,
          sizeBytes: att.sizeBytes,
        });
      }
    }
  }

  if (list.length === 0 && notice.mediaUrl && notice.mediaUrl.trim()) {
    const url = notice.mediaUrl.trim();
    const inferredVideo =
      notice.mediaType === 'video' || /\.(mp4|webm|mov)(\?.*)?$/i.test(url);
    list.push({
      id: `primary-${notice.id}`,
      type: inferredVideo ? 'video' : 'image',
      url,
      fileName: notice.title,
    });
  }

  return list;
}
