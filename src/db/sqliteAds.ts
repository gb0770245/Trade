import { getSqliteDb } from './sqliteOrders.ts';
import { isSqlConfigured, createPool } from './index.ts';
import type {
  AdMobPlacementConfig,
  LiveAdActionType,
  LiveAdCampaign,
  LiveAdsAnalyticsSummary,
} from '../types/index.ts';

let adsTablesInitialized = false;

const VALID_ACTION_TYPES = new Set<LiveAdActionType>([
  'url',
  'invest',
  'recharge',
  'p2p',
  'rewards',
  'download',
  'support',
  'notice',
  'shop',
]);

const DEFAULT_PLACEMENTS: AdMobPlacementConfig = {
  home: true,
  invest: true,
  notice: true,
  blog: true,
  account: true,
};

export function sanitizeAdActionType(val: any): LiveAdActionType {
  const s = String(val || 'invest').trim().toLowerCase() as LiveAdActionType;
  return VALID_ACTION_TYPES.has(s) ? s : 'invest';
}

export function sanitizeSafeAdUrl(rawUrl: any): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeSafeImageUrl(rawUrl: any): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/jpg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('data:image/gif;base64,')
  ) {
    // Limit inline base64 image size to ~450KB for fast real-time SSE delivery
    return trimmed.length <= 650000 ? trimmed : '';
  }
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  return sanitizeSafeAdUrl(trimmed);
}

export function sanitizePlacements(raw: any): AdMobPlacementConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PLACEMENTS };
  }
  return {
    home: raw.home !== false,
    invest: raw.invest !== false,
    notice: raw.notice !== false,
    blog: raw.blog !== false,
    account: raw.account !== false,
  };
}

export function initSqliteAdsTables(): void {
  if (adsTablesInitialized) return;
  const db = getSqliteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS live_ads (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      cta_text TEXT NOT NULL DEFAULT 'Open',
      badge_text TEXT NOT NULL DEFAULT 'Ad',
      image_url TEXT NOT NULL DEFAULT '',
      action_type TEXT NOT NULL DEFAULT 'invest',
      action_url TEXT NOT NULL DEFAULT '',
      placements_json TEXT NOT NULL DEFAULT '{"home":true,"invest":true,"notice":true,"blog":true,"account":true}',
      priority INTEGER NOT NULL DEFAULT 10,
      is_active INTEGER NOT NULL DEFAULT 1,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_live_ads_active_priority ON live_ads(is_active DESC, priority DESC, updated_at DESC);

    CREATE TABLE IF NOT EXISTS ad_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_uid TEXT UNIQUE,
      ad_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      placement TEXT NOT NULL DEFAULT 'home',
      source TEXT NOT NULL DEFAULT 'sponsored',
      user_id TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ad_events_created ON ad_events(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_ad_events_ad_id ON ad_events(ad_id);
    CREATE INDEX IF NOT EXISTS idx_ad_events_type ON ad_events(event_type);
  `);
  adsTablesInitialized = true;
}

function mapRowToLiveAd(row: any): LiveAdCampaign {
  let placements: AdMobPlacementConfig = { ...DEFAULT_PLACEMENTS };
  try {
    const parsed = JSON.parse(String(row.placements_json || '{}'));
    placements = sanitizePlacements(parsed);
  } catch {}
  return {
    id: String(row.id),
    title: String(row.title || ''),
    description: String(row.description || ''),
    ctaText: String(row.cta_text || 'Explore'),
    badgeText: String(row.badge_text || 'Ad'),
    imageUrl: String(row.image_url || ''),
    actionType: sanitizeAdActionType(row.action_type),
    actionUrl: String(row.action_url || ''),
    placements,
    priority: Number(row.priority) || 10,
    isActive: row.is_active === true || Number(row.is_active) === 1,
    impressions: Math.max(0, Number(row.impressions) || 0),
    clicks: Math.max(0, Number(row.clicks) || 0),
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

export function listLiveAdsFromSql(onlyActive = false): LiveAdCampaign[] {
  initSqliteAdsTables();
  const db = getSqliteDb();
  const sql = onlyActive
    ? `SELECT * FROM live_ads WHERE is_active = 1 ORDER BY priority DESC, updated_at DESC`
    : `SELECT * FROM live_ads ORDER BY is_active DESC, priority DESC, updated_at DESC`;
  const rows = db.prepare(sql).all();
  return rows.map(mapRowToLiveAd);
}

export function getLiveAdByIdFromSql(id: string): LiveAdCampaign | null {
  initSqliteAdsTables();
  const db = getSqliteDb();
  const row = db.prepare(`SELECT * FROM live_ads WHERE id = ?`).get(String(id));
  return row ? mapRowToLiveAd(row) : null;
}

export function upsertLiveAdInSql(input: Partial<LiveAdCampaign> & { id?: string }): LiveAdCampaign {
  initSqliteAdsTables();
  const db = getSqliteDb();
  const now = Date.now();
  const id = String(input.id || `ad-${now}-${Math.random().toString(36).slice(2, 7)}`).trim();
  const existing = getLiveAdByIdFromSql(id);

  const actionType = sanitizeAdActionType(input.actionType ?? existing?.actionType ?? 'invest');
  const actionUrl = actionType === 'url'
    ? sanitizeSafeAdUrl(input.actionUrl ?? existing?.actionUrl ?? '')
    : '';
  const imageUrl = sanitizeSafeImageUrl(input.imageUrl ?? existing?.imageUrl ?? '');
  const placements = sanitizePlacements(input.placements ?? existing?.placements ?? DEFAULT_PLACEMENTS);
  const title = String(input.title ?? existing?.title ?? 'Sponsored Announcement').trim().slice(0, 120);
  const description = String(input.description ?? existing?.description ?? '').trim().slice(0, 220);
  const ctaText = String(input.ctaText ?? existing?.ctaText ?? 'Explore').trim().slice(0, 28) || 'Explore';
  const badgeText = String(input.badgeText ?? existing?.badgeText ?? 'Ad').trim().slice(0, 18) || 'Ad';
  const priority = Math.max(1, Math.min(999, Number(input.priority ?? existing?.priority ?? 10) || 10));
  const isActive = input.isActive !== undefined ? Boolean(input.isActive) : (existing ? existing.isActive : true);
  const impressions = Math.max(
    Number(existing?.impressions || 0),
    Number(input.impressions || 0)
  );
  const clicks = Math.max(
    Number(existing?.clicks || 0),
    Number(input.clicks || 0)
  );
  const createdAt = existing?.createdAt || Number(input.createdAt) || now;
  const updatedAt = Number(input.updatedAt) || now;

  db.prepare(`
    INSERT INTO live_ads (
      id, title, description, cta_text, badge_text, image_url,
      action_type, action_url, placements_json, priority, is_active,
      impressions, clicks, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      cta_text = excluded.cta_text,
      badge_text = excluded.badge_text,
      image_url = excluded.image_url,
      action_type = excluded.action_type,
      action_url = excluded.action_url,
      placements_json = excluded.placements_json,
      priority = excluded.priority,
      is_active = excluded.is_active,
      impressions = MAX(live_ads.impressions, excluded.impressions),
      clicks = MAX(live_ads.clicks, excluded.clicks),
      updated_at = excluded.updated_at
  `).run(
    id,
    title,
    description,
    ctaText,
    badgeText,
    imageUrl,
    actionType,
    actionUrl,
    JSON.stringify(placements),
    priority,
    isActive ? 1 : 0,
    impressions,
    clicks,
    createdAt,
    updatedAt
  );

  return getLiveAdByIdFromSql(id)!;
}

export function toggleLiveAdActiveInSql(id: string, nextActive?: boolean): LiveAdCampaign | null {
  initSqliteAdsTables();
  const existing = getLiveAdByIdFromSql(id);
  if (!existing) return null;
  const target = nextActive !== undefined ? Boolean(nextActive) : !existing.isActive;
  const db = getSqliteDb();
  const now = Date.now();
  db.prepare(`UPDATE live_ads SET is_active = ?, updated_at = ? WHERE id = ?`).run(
    target ? 1 : 0,
    now,
    existing.id
  );
  return getLiveAdByIdFromSql(existing.id);
}

export function deleteLiveAdFromSql(id: string): boolean {
  initSqliteAdsTables();
  const db = getSqliteDb();
  const info = db.prepare(`DELETE FROM live_ads WHERE id = ?`).run(String(id));
  return (info.changes || 0) > 0;
}

export function recordAdEventInSql(params: {
  adId: string;
  eventType: 'impression' | 'click';
  placement: string;
  source: 'sponsored' | 'adsense' | 'admob' | 'fallback';
  userId?: string;
}): { eventUid: string; createdAt: number } {
  initSqliteAdsTables();
  const db = getSqliteDb();
  const now = Date.now();
  const eventUid = `adev-${now}-${Math.random().toString(36).slice(2, 9)}`;
  const adId = String(params.adId || 'network-ad').trim().slice(0, 80);
  const eventType = params.eventType === 'click' ? 'click' : 'impression';
  const placement = String(params.placement || 'home').trim().slice(0, 24);
  const source =
    params.source === 'adsense' || params.source === 'admob' || params.source === 'fallback'
      ? params.source
      : 'sponsored';
  const userId = String(params.userId || '').trim().slice(0, 64);

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO ad_events (event_uid, ad_id, event_type, placement, source, user_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(eventUid, adId, eventType, placement, source, userId, now);

    if (source === 'sponsored') {
      if (eventType === 'click') {
        db.prepare(`UPDATE live_ads SET clicks = clicks + 1 WHERE id = ?`).run(adId);
      } else {
        db.prepare(`UPDATE live_ads SET impressions = impressions + 1 WHERE id = ?`).run(adId);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    throw err;
  }

  return { eventUid, createdAt: now };
}

export function getAdsAnalyticsSummaryFromSql(activeViewers = 0): LiveAdsAnalyticsSummary {
  initSqliteAdsTables();
  const db = getSqliteDb();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartMs = startOfToday.getTime();
  const last24hMs = Date.now() - 24 * 60 * 60 * 1000;

  const totalsRow: any = db.prepare(`
    SELECT
      SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS total_impressions,
      SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS total_clicks,
      SUM(CASE WHEN event_type = 'impression' AND created_at >= ? THEN 1 ELSE 0 END) AS today_impressions,
      SUM(CASE WHEN event_type = 'click' AND created_at >= ? THEN 1 ELSE 0 END) AS today_clicks,
      SUM(CASE WHEN event_type = 'impression' AND created_at >= ? THEN 1 ELSE 0 END) AS last24h_impressions,
      SUM(CASE WHEN event_type = 'click' AND created_at >= ? THEN 1 ELSE 0 END) AS last24h_clicks
    FROM ad_events
  `).get(todayStartMs, todayStartMs, last24hMs, last24hMs);

  const placementRows: any[] = db.prepare(`
    SELECT
      placement,
      SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS impressions,
      SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS clicks
    FROM ad_events
    WHERE created_at >= ?
    GROUP BY placement
  `).all(last24hMs);

  const sourceRows: any[] = db.prepare(`
    SELECT
      source,
      SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS impressions,
      SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS clicks
    FROM ad_events
    WHERE created_at >= ?
    GROUP BY source
  `).all(last24hMs);

  const totalImpressions = Number(totalsRow?.total_impressions || 0);
  const totalClicks = Number(totalsRow?.total_clicks || 0);
  const todayImpressions = Number(totalsRow?.today_impressions || 0);
  const todayClicks = Number(totalsRow?.today_clicks || 0);
  const ctrPercent =
    totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;
  const todayCtrPercent =
    todayImpressions > 0 ? Number(((todayClicks / todayImpressions) * 100).toFixed(2)) : 0;

  const byPlacement: Record<string, { impressions: number; clicks: number }> = {};
  for (const r of placementRows) {
    byPlacement[String(r.placement || 'home')] = {
      impressions: Number(r.impressions || 0),
      clicks: Number(r.clicks || 0),
    };
  }

  const bySource: Record<string, { impressions: number; clicks: number }> = {};
  for (const r of sourceRows) {
    bySource[String(r.source || 'sponsored')] = {
      impressions: Number(r.impressions || 0),
      clicks: Number(r.clicks || 0),
    };
  }

  const activeCampaignsCount = Number(
    (db.prepare(`SELECT COUNT(*) AS cnt FROM live_ads WHERE is_active = 1`).get() as any)?.cnt || 0
  );

  return {
    activeViewers: Math.max(0, Number(activeViewers) || 0),
    activeCampaignsCount,
    totalImpressions,
    totalClicks,
    ctrPercent,
    todayImpressions,
    todayClicks,
    todayCtrPercent,
    byPlacement,
    bySource,
    updatedAt: Date.now(),
  };
}

// =========================================================
// POSTGRESQL BIDIRECTIONAL SYNC
// =========================================================
export async function upsertLiveAdToPostgres(ad: LiveAdCampaign): Promise<void> {
  if (!isSqlConfigured) return;
  try {
    const pool = createPool();
    await pool.query(
      `INSERT INTO live_ads (
        id, title, description, cta_text, badge_text, image_url,
        action_type, action_url, placements_json, priority, is_active,
        impressions, clicks, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        cta_text = EXCLUDED.cta_text,
        badge_text = EXCLUDED.badge_text,
        image_url = EXCLUDED.image_url,
        action_type = EXCLUDED.action_type,
        action_url = EXCLUDED.action_url,
        placements_json = EXCLUDED.placements_json,
        priority = EXCLUDED.priority,
        is_active = EXCLUDED.is_active,
        impressions = GREATEST(live_ads.impressions, EXCLUDED.impressions),
        clicks = GREATEST(live_ads.clicks, EXCLUDED.clicks),
        updated_at = EXCLUDED.updated_at`,
      [
        ad.id,
        ad.title,
        ad.description,
        ad.ctaText,
        ad.badgeText,
        ad.imageUrl,
        ad.actionType,
        ad.actionUrl,
        JSON.stringify(ad.placements),
        ad.priority,
        ad.isActive,
        ad.impressions,
        ad.clicks,
        ad.createdAt,
        ad.updatedAt,
      ]
    );
  } catch (err: any) {
    console.warn('[PostgreSQL Live Ads] Upsert note:', err?.message || err);
  }
}

export async function deleteLiveAdFromPostgres(id: string): Promise<void> {
  if (!isSqlConfigured) return;
  try {
    const pool = createPool();
    await pool.query(`DELETE FROM live_ads WHERE id = $1`, [String(id)]);
  } catch (err: any) {
    console.warn('[PostgreSQL Live Ads] Delete note:', err?.message || err);
  }
}

export async function recordAdEventToPostgres(params: {
  eventUid: string;
  adId: string;
  eventType: 'impression' | 'click';
  placement: string;
  source: 'sponsored' | 'adsense' | 'admob' | 'fallback';
  userId?: string;
  createdAt: number;
}): Promise<void> {
  if (!isSqlConfigured) return;
  try {
    const pool = createPool();
    await pool.query(
      `INSERT INTO ad_events (event_uid, ad_id, event_type, placement, source, user_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (event_uid) DO NOTHING`,
      [
        params.eventUid,
        params.adId,
        params.eventType,
        params.placement,
        params.source,
        params.userId || '',
        params.createdAt,
      ]
    );
    if (params.source === 'sponsored') {
      if (params.eventType === 'click') {
        await pool.query(`UPDATE live_ads SET clicks = clicks + 1 WHERE id = $1`, [params.adId]);
      } else {
        await pool.query(`UPDATE live_ads SET impressions = impressions + 1 WHERE id = $1`, [params.adId]);
      }
    }
  } catch (err: any) {
    console.warn('[PostgreSQL Ad Events] Insert note:', err?.message || err);
  }
}

export async function syncAdsWithPostgres(): Promise<{ campaigns: number; events: number }> {
  initSqliteAdsTables();
  if (!isSqlConfigured) {
    const local = listLiveAdsFromSql(false);
    return { campaigns: local.length, events: 0 };
  }

  const pool = createPool();
  const db = getSqliteDb();

  // 1. Pull authoritative campaigns from PostgreSQL
  let pgAds: LiveAdCampaign[] = [];
  try {
    const res = await pool.query(`SELECT * FROM live_ads ORDER BY priority DESC, updated_at DESC`);
    pgAds = res.rows.map(mapRowToLiveAd);
  } catch (err: any) {
    console.warn('[PostgreSQL Live Ads] Pull note:', err?.message || err);
  }

  const localAds = listLiveAdsFromSql(false);
  if (pgAds.length > 0) {
    const pgIds = new Set(pgAds.map((a) => a.id));
    for (const pgAd of pgAds) {
      upsertLiveAdInSql(pgAd);
    }
    // Also push any newer local-only campaigns up to PG
    for (const loc of localAds) {
      if (!pgIds.has(loc.id)) {
        await upsertLiveAdToPostgres(loc);
      }
    }
  } else if (localAds.length > 0) {
    for (const loc of localAds) {
      await upsertLiveAdToPostgres(loc);
    }
  }

  // 2. Pull recent ad_events (last 7 days, up to 5000 rows) from PostgreSQL so analytics survive redeploys
  let syncedEvents = 0;
  try {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const evRes = await pool.query(
      `SELECT event_uid, ad_id, event_type, placement, source, user_id, created_at
       FROM ad_events
       WHERE created_at >= $1
       ORDER BY created_at DESC
       LIMIT 5000`,
      [sevenDaysAgo]
    );
    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO ad_events (event_uid, ad_id, event_type, placement, source, user_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    db.exec('BEGIN');
    try {
      for (const r of evRes.rows) {
        insertStmt.run(
          String(r.event_uid),
          String(r.ad_id),
          String(r.event_type),
          String(r.placement || 'home'),
          String(r.source || 'sponsored'),
          String(r.user_id || ''),
          Number(r.created_at) || Date.now()
        );
      }
      db.exec('COMMIT');
    } catch (txErr) {
      try {
        db.exec('ROLLBACK');
      } catch {}
      throw txErr;
    }
    syncedEvents = evRes.rows.length;
  } catch (err: any) {
    console.warn('[PostgreSQL Ad Events] Pull note:', err?.message || err);
  }

  return {
    campaigns: listLiveAdsFromSql(false).length,
    events: syncedEvents,
  };
}
