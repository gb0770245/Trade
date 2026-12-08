import { getSqliteDb } from './sqliteOrders.ts';

export type SecurityEventType =
  | 'register'
  | 'login'
  | 'session'
  | 'heartbeat'
  | 'bank_save'
  | 'kyc_submit'
  | 'promo_redeem'
  | 'recharge'
  | 'withdraw'
  | 'blocked_attempt';

export interface SecurityEventRecord {
  id: number;
  userId: string;
  userPhone: string;
  userNickname: string;
  eventType: SecurityEventType;
  ipAddress: string;
  deviceId: string;
  deviceFingerprint: string;
  userAgent: string;
  meta: Record<string, any>;
  createdAt: number;
}

export interface LiveUserPresenceRecord {
  userId: string;
  userPhone: string;
  userNickname: string;
  currentIp: string;
  ipSubnet: string;
  previousIp: string;
  isProxySuspected: boolean;
  ipSource: string;
  deviceId: string;
  deviceFingerprint: string;
  userAgent: string;
  activeScreen: string;
  ipChanges24h: number;
  lastSeenAt: number;
  firstSeenAt: number;
  latitude: number | null;
  longitude: number | null;
  locationAccuracy: number | null;
  locationAddress: string;
  locationPermission: string;
  locationUpdatedAt: number;
}

export interface BlockedIpRecord {
  ipAddress: string;
  reason: string;
  blockedBy: string;
  createdAt: number;
}

const VALID_EVENT_TYPES = new Set<SecurityEventType>([
  'register',
  'login',
  'session',
  'heartbeat',
  'bank_save',
  'kyc_submit',
  'promo_redeem',
  'recharge',
  'withdraw',
  'blocked_attempt',
]);

let antiFraudTableInitialized = false;

export function initSqliteAntiFraudTable(): void {
  if (antiFraudTableInitialized) return;
  const db = getSqliteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_security_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      event_type TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      device_id TEXT DEFAULT '',
      device_fingerprint TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      meta_json TEXT DEFAULT '{}',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sec_events_user ON user_security_events(user_id);
    CREATE INDEX IF NOT EXISTS idx_sec_events_ip ON user_security_events(ip_address);
    CREATE INDEX IF NOT EXISTS idx_sec_events_dev_id ON user_security_events(device_id);
    CREATE INDEX IF NOT EXISTS idx_sec_events_dev_fp ON user_security_events(device_fingerprint);
    CREATE INDEX IF NOT EXISTS idx_sec_events_created ON user_security_events(created_at DESC);

    CREATE TABLE IF NOT EXISTS user_live_presence (
      user_id TEXT PRIMARY KEY,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      current_ip TEXT NOT NULL DEFAULT 'unknown',
      ip_subnet TEXT DEFAULT '',
      previous_ip TEXT DEFAULT '',
      is_proxy_suspected INTEGER NOT NULL DEFAULT 0,
      ip_source TEXT DEFAULT '',
      device_id TEXT DEFAULT '',
      device_fingerprint TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      active_screen TEXT DEFAULT 'home',
      ip_changes_24h INTEGER NOT NULL DEFAULT 0,
      last_seen_at INTEGER NOT NULL,
      first_seen_at INTEGER NOT NULL,
      latitude REAL DEFAULT NULL,
      longitude REAL DEFAULT NULL,
      location_accuracy REAL DEFAULT NULL,
      location_address TEXT DEFAULT '',
      location_permission TEXT DEFAULT 'unknown',
      location_updated_at INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_live_presence_seen ON user_live_presence(last_seen_at DESC);
    CREATE INDEX IF NOT EXISTS idx_live_presence_ip ON user_live_presence(current_ip);

    CREATE TABLE IF NOT EXISTS blocked_ips (
      ip_address TEXT PRIMARY KEY,
      reason TEXT NOT NULL DEFAULT 'Blocked by Admin',
      blocked_by TEXT NOT NULL DEFAULT 'Admin',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_blocked_ips_created ON blocked_ips(created_at DESC);
  `);

  // Safe migration for existing databases created prior to live GPS columns
  const cols = db.prepare(`PRAGMA table_info(user_live_presence)`).all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  const migrations: Array<[string, string]> = [
    ['latitude', 'ALTER TABLE user_live_presence ADD COLUMN latitude REAL DEFAULT NULL'],
    ['longitude', 'ALTER TABLE user_live_presence ADD COLUMN longitude REAL DEFAULT NULL'],
    ['location_accuracy', 'ALTER TABLE user_live_presence ADD COLUMN location_accuracy REAL DEFAULT NULL'],
    ['location_address', "ALTER TABLE user_live_presence ADD COLUMN location_address TEXT DEFAULT ''"],
    ['location_permission', "ALTER TABLE user_live_presence ADD COLUMN location_permission TEXT DEFAULT 'unknown'"],
    ['location_updated_at', 'ALTER TABLE user_live_presence ADD COLUMN location_updated_at INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [col, sql] of migrations) {
    if (!colNames.has(col)) {
      try {
        db.exec(sql);
      } catch {}
    }
  }

  antiFraudTableInitialized = true;
}

function mapRowToSecurityEvent(row: any): SecurityEventRecord {
  let meta: Record<string, any> = {};
  try {
    meta = row.meta_json ? JSON.parse(String(row.meta_json)) : {};
  } catch {
    meta = {};
  }
  const rawType = String(row.event_type || 'session') as SecurityEventType;
  return {
    id: Number(row.id) || 0,
    userId: String(row.user_id || ''),
    userPhone: String(row.user_phone || ''),
    userNickname: String(row.user_nickname || ''),
    eventType: VALID_EVENT_TYPES.has(rawType) ? rawType : 'session',
    ipAddress: String(row.ip_address || 'unknown'),
    deviceId: String(row.device_id || ''),
    deviceFingerprint: String(row.device_fingerprint || ''),
    userAgent: String(row.user_agent || ''),
    meta,
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function mapRowToLivePresence(row: any): LiveUserPresenceRecord {
  const lat = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
  const lng = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;
  const acc = row.location_accuracy !== null && row.location_accuracy !== undefined ? Number(row.location_accuracy) : null;
  return {
    userId: String(row.user_id || ''),
    userPhone: String(row.user_phone || ''),
    userNickname: String(row.user_nickname || ''),
    currentIp: String(row.current_ip || 'unknown'),
    ipSubnet: String(row.ip_subnet || ''),
    previousIp: String(row.previous_ip || ''),
    isProxySuspected: Boolean(row.is_proxy_suspected),
    ipSource: String(row.ip_source || ''),
    deviceId: String(row.device_id || ''),
    deviceFingerprint: String(row.device_fingerprint || ''),
    userAgent: String(row.user_agent || ''),
    activeScreen: String(row.active_screen || 'home'),
    ipChanges24h: Number(row.ip_changes_24h) || 0,
    lastSeenAt: Number(row.last_seen_at) || 0,
    firstSeenAt: Number(row.first_seen_at) || 0,
    latitude: lat !== null && Number.isFinite(lat) ? lat : null,
    longitude: lng !== null && Number.isFinite(lng) ? lng : null,
    locationAccuracy: acc !== null && Number.isFinite(acc) ? acc : null,
    locationAddress: String(row.location_address || ''),
    locationPermission: String(row.location_permission || 'unknown'),
    locationUpdatedAt: Number(row.location_updated_at) || 0,
  };
}

export function sanitizeSecurityToken(raw: unknown, maxLen = 80): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._:-]/g, '')
    .slice(0, maxLen);
}

export function upsertLiveUserPresenceInSql(input: {
  userId: string;
  userPhone?: string;
  userNickname?: string;
  currentIp: string;
  ipSubnet?: string;
  isProxySuspected?: boolean;
  ipSource?: string;
  deviceId?: string;
  deviceFingerprint?: string;
  userAgent?: string;
  activeScreen?: string;
}): { ipChanged: boolean; previousIp: string; ipChanges24h: number } {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();

  const cleanUserId = String(input.userId || '').trim().slice(0, 80);
  if (!cleanUserId) return { ipChanged: false, previousIp: '', ipChanges24h: 0 };

  const cleanPhone = String(input.userPhone || '').replace(/\D/g, '').slice(-10);
  const cleanNickname = String(input.userNickname || '').trim().slice(0, 80);
  const cleanIp = String(input.currentIp || 'unknown').trim().slice(0, 64) || 'unknown';
  const cleanSubnet = String(input.ipSubnet || '').trim().slice(0, 64);
  const cleanSource = String(input.ipSource || '').trim().slice(0, 40);
  const cleanDevId = sanitizeSecurityToken(input.deviceId, 80);
  const cleanDevFp = sanitizeSecurityToken(input.deviceFingerprint, 80);
  const cleanUa = String(input.userAgent || '').trim().slice(0, 240);
  const cleanScreen = String(input.activeScreen || 'home').trim().slice(0, 40) || 'home';
  const nowMs = Date.now();

  const existing = db
    .prepare(
      `SELECT current_ip, previous_ip, ip_changes_24h, last_seen_at, first_seen_at
       FROM user_live_presence WHERE user_id = ?`
    )
    .get(cleanUserId) as any;

  let previousIp = existing ? String(existing.previous_ip || '') : '';
  let ipChanges24h = existing ? Number(existing.ip_changes_24h || 0) : 0;
  let ipChanged = false;

  if (existing) {
    const prevCurrent = String(existing.current_ip || '');
    const lastSeen = Number(existing.last_seen_at || 0);
    // Reset 24h rolling counter if last seen > 24h ago
    if (nowMs - lastSeen > 24 * 60 * 60 * 1000) {
      ipChanges24h = 0;
    }
    if (prevCurrent && prevCurrent !== 'unknown' && cleanIp !== 'unknown' && prevCurrent !== cleanIp) {
      ipChanged = true;
      previousIp = prevCurrent;
      ipChanges24h += 1;
    }
  }

  db.prepare(
    `INSERT INTO user_live_presence (
      user_id, user_phone, user_nickname, current_ip, ip_subnet, previous_ip,
      is_proxy_suspected, ip_source, device_id, device_fingerprint, user_agent,
      active_screen, ip_changes_24h, last_seen_at, first_seen_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      user_phone = CASE WHEN excluded.user_phone != '' THEN excluded.user_phone ELSE user_live_presence.user_phone END,
      user_nickname = CASE WHEN excluded.user_nickname != '' THEN excluded.user_nickname ELSE user_live_presence.user_nickname END,
      current_ip = excluded.current_ip,
      ip_subnet = excluded.ip_subnet,
      previous_ip = excluded.previous_ip,
      is_proxy_suspected = excluded.is_proxy_suspected,
      ip_source = excluded.ip_source,
      device_id = CASE WHEN excluded.device_id != '' THEN excluded.device_id ELSE user_live_presence.device_id END,
      device_fingerprint = CASE WHEN excluded.device_fingerprint != '' THEN excluded.device_fingerprint ELSE user_live_presence.device_fingerprint END,
      user_agent = excluded.user_agent,
      active_screen = excluded.active_screen,
      ip_changes_24h = excluded.ip_changes_24h,
      last_seen_at = excluded.last_seen_at`
  ).run(
    cleanUserId,
    cleanPhone,
    cleanNickname,
    cleanIp,
    cleanSubnet,
    previousIp,
    input.isProxySuspected ? 1 : 0,
    cleanSource,
    cleanDevId,
    cleanDevFp,
    cleanUa,
    cleanScreen,
    ipChanges24h,
    nowMs,
    existing ? Number(existing.first_seen_at || nowMs) : nowMs
  );

  return { ipChanged, previousIp, ipChanges24h };
}

export function listLiveUserPresenceFromSql(limit = 300): LiveUserPresenceRecord[] {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();
  const safeLimit = Math.min(1000, Math.max(10, Number(limit) || 300));
  const rows = db
    .prepare('SELECT * FROM user_live_presence ORDER BY last_seen_at DESC LIMIT ?')
    .all(safeLimit);
  return rows.map(mapRowToLivePresence);
}

export function getLiveUserPresenceByIdFromSql(userId: string): LiveUserPresenceRecord | null {
  initSqliteAntiFraudTable();
  const cleanUserId = String(userId || '').trim().slice(0, 80);
  if (!cleanUserId) return null;
  const db = getSqliteDb();
  const row = db
    .prepare('SELECT * FROM user_live_presence WHERE user_id = ?')
    .get(cleanUserId);
  return row ? mapRowToLivePresence(row) : null;
}

export function updateLiveUserLocationInSql(input: {
  userId: string;
  userPhone?: string;
  userNickname?: string;
  currentIp?: string;
  ipSubnet?: string;
  isProxySuspected?: boolean;
  ipSource?: string;
  deviceId?: string;
  deviceFingerprint?: string;
  userAgent?: string;
  activeScreen?: string;
  latitude?: number | null;
  longitude?: number | null;
  locationAccuracy?: number | null;
  locationAddress?: string;
  locationPermission: string;
}): { updated: boolean; locationUpdatedAt: number } {
  initSqliteAntiFraudTable();
  const cleanUserId = String(input.userId || '').trim().slice(0, 80);
  if (!cleanUserId) return { updated: false, locationUpdatedAt: 0 };

  // Ensure row exists and IP presence is refreshed first
  upsertLiveUserPresenceInSql({
    userId: cleanUserId,
    userPhone: input.userPhone,
    userNickname: input.userNickname,
    currentIp: input.currentIp || 'unknown',
    ipSubnet: input.ipSubnet,
    isProxySuspected: input.isProxySuspected,
    ipSource: input.ipSource,
    deviceId: input.deviceId,
    deviceFingerprint: input.deviceFingerprint,
    userAgent: input.userAgent,
    activeScreen: input.activeScreen,
  });

  const db = getSqliteDb();
  const nowMs = Date.now();
  const validPerm = ['granted', 'denied', 'prompt', 'unsupported', 'revoked', 'unknown'].includes(
    input.locationPermission
  )
    ? input.locationPermission
    : 'unknown';

  const latVal = input.latitude;
  const lngVal = input.longitude;
  const hasCoords =
    typeof latVal === 'number' &&
    typeof lngVal === 'number' &&
    Number.isFinite(latVal) &&
    Number.isFinite(lngVal) &&
    latVal >= -90 &&
    latVal <= 90 &&
    lngVal >= -180 &&
    lngVal <= 180;

  if (validPerm === 'revoked') {
    db.prepare(
      `UPDATE user_live_presence
       SET latitude = NULL, longitude = NULL, location_accuracy = NULL,
           location_address = '', location_permission = 'revoked', location_updated_at = ?
       WHERE user_id = ?`
    ).run(nowMs, cleanUserId);
    return { updated: true, locationUpdatedAt: nowMs };
  }

  if (hasCoords) {
    const cleanAcc =
      typeof input.locationAccuracy === 'number' && Number.isFinite(input.locationAccuracy) && input.locationAccuracy >= 0
        ? Math.round(input.locationAccuracy)
        : null;
    const cleanAddr = String(input.locationAddress || '').trim().slice(0, 260);
    db.prepare(
      `UPDATE user_live_presence
       SET latitude = ?, longitude = ?, location_accuracy = ?,
           location_address = CASE WHEN ? != '' THEN ? ELSE location_address END,
           location_permission = ?, location_updated_at = ?, last_seen_at = ?
       WHERE user_id = ?`
    ).run(
      latVal as number,
      lngVal as number,
      cleanAcc,
      cleanAddr,
      cleanAddr,
      validPerm,
      nowMs,
      nowMs,
      cleanUserId
    );
    return { updated: true, locationUpdatedAt: nowMs };
  }

  // Permission-only update (e.g. denied / prompt / unsupported)
  db.prepare(
    `UPDATE user_live_presence
     SET location_permission = ?, last_seen_at = ?
     WHERE user_id = ?`
  ).run(validPerm, nowMs, cleanUserId);
  return { updated: true, locationUpdatedAt: nowMs };
}

export function recordSecurityEventInSql(input: {
  userId: string;
  userPhone?: string;
  userNickname?: string;
  eventType: SecurityEventType;
  ipAddress: string;
  ipSubnet?: string;
  isProxySuspected?: boolean;
  ipSource?: string;
  deviceId?: string;
  deviceFingerprint?: string;
  userAgent?: string;
  activeScreen?: string;
  meta?: Record<string, any>;
}): { recorded: boolean; deduplicated?: boolean; ipChanged?: boolean } {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();

  const cleanUserId = String(input.userId || '').trim().slice(0, 80);
  if (!cleanUserId) return { recorded: false };

  const cleanPhone = String(input.userPhone || '').replace(/\D/g, '').slice(-10);
  const cleanNickname = String(input.userNickname || '').trim().slice(0, 80);
  const cleanType: SecurityEventType = VALID_EVENT_TYPES.has(input.eventType)
    ? input.eventType
    : 'session';
  const cleanIp = String(input.ipAddress || 'unknown').trim().slice(0, 64) || 'unknown';
  const cleanDevId = sanitizeSecurityToken(input.deviceId, 80);
  const cleanDevFp = sanitizeSecurityToken(input.deviceFingerprint, 80);
  const cleanUa = String(input.userAgent || '').trim().slice(0, 240);
  const nowMs = Date.now();

  // Always update real-time presence table on every event (except blocked_attempt without valid user)
  const presenceRes = upsertLiveUserPresenceInSql({
    userId: cleanUserId,
    userPhone: cleanPhone,
    userNickname: cleanNickname,
    currentIp: cleanIp,
    ipSubnet: input.ipSubnet,
    isProxySuspected: input.isProxySuspected,
    ipSource: input.ipSource,
    deviceId: cleanDevId,
    deviceFingerprint: cleanDevFp,
    userAgent: cleanUa,
    activeScreen: input.activeScreen,
  });

  // For rapid heartbeat/session pings where IP did NOT change, deduplicate historical log writes within 5 minutes
  if ((cleanType === 'session' || cleanType === 'heartbeat') && !presenceRes.ipChanged) {
    const fiveMinsAgo = nowMs - 5 * 60 * 1000;
    const recentSame = db
      .prepare(
        `SELECT id FROM user_security_events
         WHERE user_id = ? AND ip_address = ? AND device_id = ? AND device_fingerprint = ? AND created_at >= ?
         LIMIT 1`
      )
      .get(cleanUserId, cleanIp, cleanDevId, cleanDevFp, fiveMinsAgo);
    if (recentSame) {
      return { recorded: false, deduplicated: true, ipChanged: false };
    }
  }

  let metaJson = '{}';
  try {
    const enrichedMeta = {
      ...(input.meta || {}),
      ...(input.ipSubnet ? { ipSubnet: input.ipSubnet } : {}),
      ...(input.isProxySuspected ? { proxySuspected: true } : {}),
      ...(presenceRes.ipChanged ? { ipChangedFrom: presenceRes.previousIp } : {}),
    };
    metaJson = JSON.stringify(enrichedMeta).slice(0, 600);
  } catch {
    metaJson = '{}';
  }

  db.prepare(
    `INSERT INTO user_security_events (
      user_id, user_phone, user_nickname, event_type, ip_address,
      device_id, device_fingerprint, user_agent, meta_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    cleanUserId,
    cleanPhone,
    cleanNickname,
    cleanType,
    cleanIp,
    cleanDevId,
    cleanDevFp,
    cleanUa,
    metaJson,
    nowMs
  );

  return { recorded: true, ipChanged: presenceRes.ipChanged };
}

export function countRecentRegistrationsByIpFromSql(
  ipAddress: string,
  windowMs = 24 * 60 * 60 * 1000
): number {
  initSqliteAntiFraudTable();
  const cleanIp = String(ipAddress || '').trim();
  if (!cleanIp || cleanIp === 'unknown') return 0;
  const db = getSqliteDb();
  const sinceMs = Date.now() - windowMs;
  const row = db
    .prepare(
      `SELECT COUNT(DISTINCT user_id) AS cnt
       FROM user_security_events
       WHERE ip_address = ? AND event_type = 'register' AND created_at >= ?`
    )
    .get(cleanIp, sinceMs) as { cnt: number };
  return Number(row?.cnt || 0);
}

export function isIpBlockedInSql(ipAddress: string): BlockedIpRecord | null {
  initSqliteAntiFraudTable();
  const cleanIp = String(ipAddress || '').trim();
  if (!cleanIp || cleanIp === 'unknown') return null;
  const db = getSqliteDb();
  const row = db
    .prepare(`SELECT ip_address, reason, blocked_by, created_at FROM blocked_ips WHERE ip_address = ?`)
    .get(cleanIp) as any;
  if (!row) return null;
  return {
    ipAddress: String(row.ip_address),
    reason: String(row.reason || 'Blocked by Admin'),
    blockedBy: String(row.blocked_by || 'Admin'),
    createdAt: Number(row.created_at || 0),
  };
}

export function blockIpInSql(ipAddress: string, reason = 'Blocked by Admin', blockedBy = 'Admin'): BlockedIpRecord {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();
  const cleanIp = String(ipAddress || '').trim().slice(0, 64);
  const cleanReason = String(reason || 'Blocked by Admin').trim().slice(0, 200) || 'Blocked by Admin';
  const cleanBy = String(blockedBy || 'Admin').trim().slice(0, 60) || 'Admin';
  const nowMs = Date.now();

  db.prepare(
    `INSERT INTO blocked_ips (ip_address, reason, blocked_by, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(ip_address) DO UPDATE SET
       reason = excluded.reason,
       blocked_by = excluded.blocked_by,
       created_at = excluded.created_at`
  ).run(cleanIp, cleanReason, cleanBy, nowMs);

  return { ipAddress: cleanIp, reason: cleanReason, blockedBy: cleanBy, createdAt: nowMs };
}

export function unblockIpInSql(ipAddress: string): boolean {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();
  const res = db
    .prepare(`DELETE FROM blocked_ips WHERE ip_address = ?`)
    .run(String(ipAddress || '').trim());
  return res.changes > 0;
}

export function listBlockedIpsFromSql(): BlockedIpRecord[] {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();
  const rows = db
    .prepare(`SELECT ip_address, reason, blocked_by, created_at FROM blocked_ips ORDER BY created_at DESC`)
    .all() as any[];
  return rows.map((r) => ({
    ipAddress: String(r.ip_address),
    reason: String(r.reason || 'Blocked by Admin'),
    blockedBy: String(r.blocked_by || 'Admin'),
    createdAt: Number(r.created_at || 0),
  }));
}

export function listRecentSecurityEventsFromSql(limit = 150): SecurityEventRecord[] {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();
  const safeLimit = Math.min(500, Math.max(10, Number(limit) || 150));
  const rows = db
    .prepare('SELECT * FROM user_security_events ORDER BY created_at DESC, id DESC LIMIT ?')
    .all(safeLimit);
  return rows.map(mapRowToSecurityEvent);
}

export function getAllSecurityEventsForAnalysisFromSql(limit = 5000): SecurityEventRecord[] {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();
  const safeLimit = Math.min(20000, Math.max(100, Number(limit) || 5000));
  const rows = db
    .prepare('SELECT * FROM user_security_events ORDER BY created_at DESC, id DESC LIMIT ?')
    .all(safeLimit);
  return rows.map(mapRowToSecurityEvent);
}

export function getEventsByIpOrSubnetFromSql(ipQuery: string, limit = 200): SecurityEventRecord[] {
  initSqliteAntiFraudTable();
  const db = getSqliteDb();
  const clean = String(ipQuery || '').trim().slice(0, 64);
  if (!clean) return [];
  const safeLimit = Math.min(500, Math.max(10, Number(limit) || 200));
  const rows = db
    .prepare(
      `SELECT * FROM user_security_events
       WHERE ip_address = ? OR ip_address LIKE ?
       ORDER BY created_at DESC, id DESC LIMIT ?`
    )
    .all(clean, `${clean}%`, safeLimit);
  return rows.map(mapRowToSecurityEvent);
}

export function getPromoRedemptionEventsFromSql(): Array<{
  userId: string;
  userPhone: string;
  redeemDateIst: string;
  promoCode: string;
  amount: number;
  createdAt: number;
}> {
  const db = getSqliteDb();
  const queryTable = (tableName: 'promo_code_redemptions' | 'promo_daily_redemptions') => {
    try {
      const rows = db
        .prepare(
          `SELECT user_id, user_phone, redeem_date_ist, promo_code, amount, created_at
           FROM ${tableName}
           ORDER BY created_at DESC LIMIT 3000`
        )
        .all() as any[];
      return rows.map((r) => ({
        userId: String(r.user_id || ''),
        userPhone: String(r.user_phone || ''),
        redeemDateIst: String(r.redeem_date_ist || ''),
        promoCode: String(r.promo_code || ''),
        amount: Number(r.amount) || 0,
        createdAt: Number(r.created_at) || 0,
      }));
    } catch {
      return [];
    }
  };

  const currentRows = queryTable('promo_code_redemptions');
  if (currentRows.length > 0) return currentRows;
  return queryTable('promo_daily_redemptions');
}
