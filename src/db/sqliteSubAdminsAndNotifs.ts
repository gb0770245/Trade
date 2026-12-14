import crypto from 'crypto';
import { getSqliteDb } from './sqliteOrders.ts';
import { isSqlConfigured, pool } from './index.ts';
import type { AdminTabKey, NotificationCategory, SubAdminRecord, UserNotificationItem } from '../types/index.ts';

export const ALL_SUB_ADMIN_PERMISSIONS: AdminTabKey[] = [
  'users',
  'orders',
  'recharges',
  'withdrawals',
  'kyc',
  'antifraud',
  'p2p',
  'products',
  'shop',
  'banners',
  'admob',
  'settings',
  'notices',
  'notifications',
  'promos',
  'otp',
  'helpcenter',
];

let tablesInitialized = false;

export function initSubAdminAndNotificationTables(): void {
  if (tablesInitialized) return;
  const db = getSqliteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS master_admin_auth (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sub_admins (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role_name TEXT NOT NULL DEFAULT 'Staff',
      password_hash TEXT NOT NULL,
      permissions_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sub_admins_username ON sub_admins(username);

    CREATE TABLE IF NOT EXISTS user_notifications (
      id TEXT PRIMARY KEY,
      target_user_id TEXT NOT NULL DEFAULT 'ALL',
      category TEXT NOT NULL DEFAULT 'system',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      action_tab TEXT DEFAULT '',
      meta_json TEXT DEFAULT '{}',
      read_by_json TEXT DEFAULT '[]',
      dismissed_by_json TEXT DEFAULT '[]',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_user_notifs_target ON user_notifications(target_user_id);
    CREATE INDEX IF NOT EXISTS idx_user_notifs_created ON user_notifications(created_at DESC);
  `);
  tablesInitialized = true;
}

// =========================================================
// PASSWORD HASHING (Node built-in crypto.scryptSync + random salt)
// =========================================================
export function hashSubAdminPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifySubAdminPassword(plainPassword: string, storedHash: string): boolean {
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(plainPassword), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeStringEqual(aStr: string, bStr: string): boolean {
  const a = Buffer.from(String(aStr), 'utf8');
  const b = Buffer.from(String(bStr), 'utf8');
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// =========================================================
// MASTER ADMIN CREDENTIALS (Username + Scrypt Hashed Password)
// =========================================================
export interface MasterAdminAuthRow {
  id: string;
  username: string;
  passwordHash: string;
  updatedAt: number;
}

export function getMasterAdminEnvCredentials(): {
  configured: boolean;
  username: string;
  password: string;
} {
  const envPass = String(process.env.MASTER_ADMIN_PASSWORD || '').trim();
  const envUser = String(process.env.MASTER_ADMIN_USERNAME || 'admin').trim().toLowerCase() || 'admin';
  return {
    configured: envPass.length > 0,
    username: envUser,
    password: envPass,
  };
}

export function getMasterAdminAuthRow(): MasterAdminAuthRow | null {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const row = db
    .prepare(`SELECT id, username, password_hash, updated_at FROM master_admin_auth WHERE id = ?`)
    .get('master') as any;
  if (!row || !row.username || !row.password_hash) return null;
  return {
    id: String(row.id),
    username: String(row.username),
    passwordHash: String(row.password_hash),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

export function getMasterAdminAuthStatus(): {
  initialized: boolean;
  envManaged: boolean;
} {
  const envCreds = getMasterAdminEnvCredentials();
  if (envCreds.configured) {
    return { initialized: true, envManaged: true };
  }
  const stored = getMasterAdminAuthRow();
  return { initialized: Boolean(stored), envManaged: false };
}

function sanitizeMasterUsername(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
}

export async function setupMasterAdminCredentials(input: {
  username: string;
  password: string;
}): Promise<{ username: string; updatedAt: number }> {
  initSubAdminAndNotificationTables();
  const envCreds = getMasterAdminEnvCredentials();
  if (envCreds.configured) {
    throw new Error('Master Admin credentials are already configured via environment secrets.');
  }

  const cleanUsername = sanitizeMasterUsername(input.username);
  if (cleanUsername.length < 3 || cleanUsername.length > 40) {
    throw new Error('Admin username must be 3 to 40 characters (letters, numbers, dot, underscore, hyphen).');
  }
  const cleanPassword = String(input.password || '').trim();
  if (cleanPassword.length < 6) {
    throw new Error('Admin password must be at least 6 characters long.');
  }

  const passwordHash = hashSubAdminPassword(cleanPassword);
  const now = Date.now();
  const db = getSqliteDb();

  // Atomic one-time claim: INSERT OR IGNORE guarantees a second caller cannot overwrite it
  const res = db
    .prepare(
      `INSERT OR IGNORE INTO master_admin_auth (id, username, password_hash, updated_at)
       VALUES ('master', ?, ?, ?)`
    )
    .run(cleanUsername, passwordHash, now);

  if (Number(res.changes || 0) === 0) {
    throw new Error('Master Admin account has already been initialized. Please sign in.');
  }

  if (isSqlConfigured && pool) {
    try {
      await pool.query(
        `INSERT INTO master_admin_auth (id, username, password_hash, updated_at)
         VALUES ('master', $1, $2, $3)
         ON CONFLICT (id) DO NOTHING`,
        [cleanUsername, passwordHash, now]
      );
    } catch (err) {
      console.warn('[MasterAdminAuth] PostgreSQL setup mirror failed:', err);
    }
  }

  return { username: cleanUsername, updatedAt: now };
}

export function authenticateMasterAdmin(
  username: string,
  password: string
): { ok: true; username: string } | { ok: false; error: string; needsSetup?: boolean } {
  initSubAdminAndNotificationTables();
  const cleanUsername = sanitizeMasterUsername(username);
  const cleanPassword = String(password || '').trim();
  if (!cleanUsername || !cleanPassword) {
    return { ok: false, error: 'Admin username and password are required.' };
  }

  // Configured environment secrets always take precedence over DB fallback hash
  const envCreds = getMasterAdminEnvCredentials();
  if (envCreds.configured) {
    const userOk = timingSafeStringEqual(cleanUsername, envCreds.username);
    const passOk = timingSafeStringEqual(cleanPassword, envCreds.password);
    if (userOk && passOk) {
      return { ok: true, username: envCreds.username };
    }
    return { ok: false, error: 'Invalid Master Admin username or password.' };
  }

  const stored = getMasterAdminAuthRow();
  if (!stored) {
    return {
      ok: false,
      needsSetup: true,
      error: 'Master Admin account is not set up yet. Complete the one-time setup form first.',
    };
  }

  const userOk = timingSafeStringEqual(cleanUsername, stored.username.toLowerCase());
  const passOk = verifySubAdminPassword(cleanPassword, stored.passwordHash);
  if (userOk && passOk) {
    return { ok: true, username: stored.username };
  }
  return { ok: false, error: 'Invalid Master Admin username or password.' };
}

export async function updateMasterAdminCredentials(input: {
  currentPassword: string;
  newUsername?: string;
  newPassword?: string;
}): Promise<{ username: string; updatedAt: number }> {
  initSubAdminAndNotificationTables();
  const envCreds = getMasterAdminEnvCredentials();
  if (envCreds.configured) {
    throw new Error(
      'Master Admin credentials are managed via server environment variables (MASTER_ADMIN_USERNAME / MASTER_ADMIN_PASSWORD). Update them in Settings -> Secrets.'
    );
  }

  const stored = getMasterAdminAuthRow();
  if (!stored) {
    throw new Error('Master Admin credentials are not initialized yet.');
  }

  const currentPass = String(input.currentPassword || '').trim();
  if (!currentPass || !verifySubAdminPassword(currentPass, stored.passwordHash)) {
    throw new Error('Current password is incorrect.');
  }

  const nextUsername = input.newUsername !== undefined && String(input.newUsername).trim()
    ? sanitizeMasterUsername(input.newUsername)
    : stored.username;
  if (nextUsername.length < 3 || nextUsername.length > 40) {
    throw new Error('Username must be 3 to 40 characters (letters, numbers, dot, underscore, hyphen).');
  }

  let nextPasswordHash = stored.passwordHash;
  const rawNewPass = String(input.newPassword || '').trim();
  if (rawNewPass.length > 0) {
    if (rawNewPass.length < 6) {
      throw new Error('New password must be at least 6 characters long.');
    }
    nextPasswordHash = hashSubAdminPassword(rawNewPass);
  }

  const now = Date.now();
  const db = getSqliteDb();
  db.prepare(
    `UPDATE master_admin_auth SET username = ?, password_hash = ?, updated_at = ? WHERE id = 'master'`
  ).run(nextUsername, nextPasswordHash, now);

  if (isSqlConfigured && pool) {
    try {
      await pool.query(
        `INSERT INTO master_admin_auth (id, username, password_hash, updated_at)
         VALUES ('master', $1, $2, $3)
         ON CONFLICT (id) DO UPDATE SET
           username = EXCLUDED.username,
           password_hash = EXCLUDED.password_hash,
           updated_at = EXCLUDED.updated_at`,
        [nextUsername, nextPasswordHash, now]
      );
    } catch (err) {
      console.warn('[MasterAdminAuth] PostgreSQL update mirror failed:', err);
    }
  }

  return { username: nextUsername, updatedAt: now };
}

export async function syncMasterAdminAuthWithPostgres(): Promise<void> {
  initSubAdminAndNotificationTables();
  if (!isSqlConfigured || !pool) return;
  try {
    const db = getSqliteDb();
    const pgRes = await pool.query(
      `SELECT id, username, password_hash, updated_at FROM master_admin_auth WHERE id = 'master' LIMIT 1`
    );
    const pgRow = pgRes.rows?.[0];
    const localRow = getMasterAdminAuthRow();

    if (pgRow && pgRow.username && pgRow.password_hash) {
      const pgUpdated = Number(pgRow.updated_at) || 0;
      if (!localRow || pgUpdated >= localRow.updatedAt) {
        db.prepare(
          `INSERT INTO master_admin_auth (id, username, password_hash, updated_at)
           VALUES ('master', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             username = excluded.username,
             password_hash = excluded.password_hash,
             updated_at = excluded.updated_at`
        ).run(String(pgRow.username), String(pgRow.password_hash), pgUpdated || Date.now());
      } else {
        await pool.query(
          `UPDATE master_admin_auth SET username = $1, password_hash = $2, updated_at = $3 WHERE id = 'master'`,
          [localRow.username, localRow.passwordHash, localRow.updatedAt]
        );
      }
    } else if (localRow) {
      await pool.query(
        `INSERT INTO master_admin_auth (id, username, password_hash, updated_at)
         VALUES ('master', $1, $2, $3)
         ON CONFLICT (id) DO NOTHING`,
        [localRow.username, localRow.passwordHash, localRow.updatedAt]
      );
    }
  } catch (err) {
    console.warn('[MasterAdminAuth] Postgres sync warning:', err);
  }
}

function sanitizePermissions(perms: any): AdminTabKey[] {
  if (!Array.isArray(perms)) return [];
  const validSet = new Set<string>(ALL_SUB_ADMIN_PERMISSIONS);
  const out: AdminTabKey[] = [];
  for (const p of perms) {
    const key = String(p || '').trim() as AdminTabKey;
    if (validSet.has(key) && !out.includes(key)) {
      out.push(key);
    }
  }
  return out;
}

function rowToSubAdmin(row: any): SubAdminRecord {
  let perms: AdminTabKey[] = [];
  try {
    const parsed = JSON.parse(String(row.permissions_json || '[]'));
    perms = sanitizePermissions(parsed);
  } catch {}
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name || row.username),
    roleName: String(row.role_name || 'Staff'),
    permissions: perms,
    isActive: row.is_active === true || Number(row.is_active) === 1,
    lastLoginAt: row.last_login_at ? Number(row.last_login_at) : null,
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

export function listSubAdminsFromSql(): SubAdminRecord[] {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const rows = db.prepare(`SELECT * FROM sub_admins ORDER BY created_at DESC`).all() as any[];
  return rows.map(rowToSubAdmin);
}

export function getSubAdminRowById(id: string): any | null {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  return db.prepare(`SELECT * FROM sub_admins WHERE id = ?`).get(String(id).trim()) || null;
}

export function getSubAdminRowByUsername(username: string): any | null {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser) return null;
  return db.prepare(`SELECT * FROM sub_admins WHERE LOWER(username) = ?`).get(cleanUser) || null;
}

export async function createSubAdminRecord(input: {
  username: string;
  displayName: string;
  roleName: string;
  password: string;
  permissions: AdminTabKey[];
  isActive?: boolean;
}): Promise<SubAdminRecord> {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const cleanUsername = String(input.username || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  if (cleanUsername.length < 3) {
    throw new Error('Username must be at least 3 characters (letters, numbers, dot, underscore, hyphen).');
  }
  if (cleanUsername === 'admin' || cleanUsername === 'master' || cleanUsername === 'superadmin') {
    throw new Error('That username is reserved for Master Admin.');
  }
  const existing = getSubAdminRowByUsername(cleanUsername);
  if (existing) {
    throw new Error(`Sub-Admin username "${cleanUsername}" already exists.`);
  }
  const cleanPass = String(input.password || '').trim();
  if (cleanPass.length < 4) {
    throw new Error('Password/PIN must be at least 4 characters long.');
  }

  const perms = sanitizePermissions(input.permissions);
  if (perms.length === 0) {
    throw new Error('Please assign at least 1 tab permission to this Sub-Admin.');
  }

  const id = `sub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const now = Date.now();
  const passwordHash = hashSubAdminPassword(cleanPass);
  const displayName = String(input.displayName || cleanUsername).trim().slice(0, 60);
  const roleName = String(input.roleName || 'Staff').trim().slice(0, 50);
  const isActive = input.isActive !== false;
  const permsJson = JSON.stringify(perms);

  db.prepare(
    `INSERT INTO sub_admins (id, username, display_name, role_name, password_hash, permissions_json, is_active, last_login_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
  ).run(id, cleanUsername, displayName, roleName, passwordHash, permsJson, isActive ? 1 : 0, now, now);

  if (isSqlConfigured && pool) {
    try {
      await pool.query(
        `INSERT INTO sub_admins (id, username, display_name, role_name, password_hash, permissions_json, is_active, last_login_at, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NULL,$8,$9)
         ON CONFLICT (id) DO UPDATE SET
           username = EXCLUDED.username,
           display_name = EXCLUDED.display_name,
           role_name = EXCLUDED.role_name,
           password_hash = EXCLUDED.password_hash,
           permissions_json = EXCLUDED.permissions_json,
           is_active = EXCLUDED.is_active,
           updated_at = EXCLUDED.updated_at`,
        [id, cleanUsername, displayName, roleName, passwordHash, permsJson, isActive, now, now]
      );
    } catch (err) {
      console.warn('[SubAdmin] PostgreSQL insert mirror failed:', err);
    }
  }

  return {
    id,
    username: cleanUsername,
    displayName,
    roleName,
    permissions: perms,
    isActive,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateSubAdminRecord(
  id: string,
  updates: {
    displayName?: string;
    roleName?: string;
    password?: string;
    permissions?: AdminTabKey[];
    isActive?: boolean;
  }
): Promise<SubAdminRecord | null> {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const existing = getSubAdminRowById(id);
  if (!existing) return null;

  const displayName =
    updates.displayName !== undefined && String(updates.displayName).trim()
      ? String(updates.displayName).trim().slice(0, 60)
      : String(existing.display_name);
  const roleName =
    updates.roleName !== undefined && String(updates.roleName).trim()
      ? String(updates.roleName).trim().slice(0, 50)
      : String(existing.role_name);
  const isActive =
    updates.isActive !== undefined
      ? Boolean(updates.isActive)
      : Number(existing.is_active) === 1;

  let perms = rowToSubAdmin(existing).permissions;
  if (updates.permissions !== undefined) {
    perms = sanitizePermissions(updates.permissions);
    if (perms.length === 0) {
      throw new Error('At least 1 permission must remain selected.');
    }
  }

  let passwordHash = String(existing.password_hash);
  if (updates.password && String(updates.password).trim().length > 0) {
    const cleanPass = String(updates.password).trim();
    if (cleanPass.length < 4) {
      throw new Error('New password/PIN must be at least 4 characters.');
    }
    passwordHash = hashSubAdminPassword(cleanPass);
  }

  const now = Date.now();
  const permsJson = JSON.stringify(perms);

  db.prepare(
    `UPDATE sub_admins
     SET display_name = ?, role_name = ?, password_hash = ?, permissions_json = ?, is_active = ?, updated_at = ?
     WHERE id = ?`
  ).run(displayName, roleName, passwordHash, permsJson, isActive ? 1 : 0, now, String(existing.id));

  if (isSqlConfigured && pool) {
    try {
      await pool.query(
        `UPDATE sub_admins
         SET display_name = $1, role_name = $2, password_hash = $3, permissions_json = $4, is_active = $5, updated_at = $6
         WHERE id = $7`,
        [displayName, roleName, passwordHash, permsJson, isActive, now, String(existing.id)]
      );
    } catch (err) {
      console.warn('[SubAdmin] PostgreSQL update mirror failed:', err);
    }
  }

  const refreshed = getSubAdminRowById(existing.id);
  return refreshed ? rowToSubAdmin(refreshed) : null;
}

export async function deleteSubAdminRecord(id: string): Promise<boolean> {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const cleanId = String(id || '').trim();
  const res = db.prepare(`DELETE FROM sub_admins WHERE id = ?`).run(cleanId);
  if (isSqlConfigured && pool) {
    try {
      await pool.query(`DELETE FROM sub_admins WHERE id = $1`, [cleanId]);
    } catch {}
  }
  return Number(res.changes || 0) > 0;
}

export async function authenticateSubAdmin(
  username: string,
  password: string
): Promise<{ ok: true; record: SubAdminRecord } | { ok: false; error: string }> {
  initSubAdminAndNotificationTables();
  const row = getSubAdminRowByUsername(username);
  if (!row) {
    return { ok: false, error: 'Invalid username or password.' };
  }
  if (Number(row.is_active) !== 1) {
    return { ok: false, error: 'This Sub-Admin account is suspended by Master Admin.' };
  }
  if (!verifySubAdminPassword(password, String(row.password_hash || ''))) {
    return { ok: false, error: 'Invalid username or password.' };
  }

  const now = Date.now();
  try {
    const db = getSqliteDb();
    db.prepare(`UPDATE sub_admins SET last_login_at = ?, updated_at = ? WHERE id = ?`).run(now, now, String(row.id));
    if (isSqlConfigured && pool) {
      await pool.query(`UPDATE sub_admins SET last_login_at = $1, updated_at = $2 WHERE id = $3`, [now, now, String(row.id)]).catch(() => {});
    }
  } catch {}

  const updated = rowToSubAdmin({ ...row, last_login_at: now, updated_at: now });
  return { ok: true, record: updated };
}

export async function syncSubAdminsWithPostgres(): Promise<void> {
  initSubAdminAndNotificationTables();
  if (!isSqlConfigured || !pool) return;
  try {
    const pgRes = await pool.query(`SELECT * FROM sub_admins ORDER BY created_at DESC`);
    const db = getSqliteDb();
    const pgIds = new Set<string>();
    for (const r of pgRes.rows || []) {
      pgIds.add(String(r.id));
      db.prepare(
        `INSERT INTO sub_admins (id, username, display_name, role_name, password_hash, permissions_json, is_active, last_login_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           username = excluded.username,
           display_name = excluded.display_name,
           role_name = excluded.role_name,
           password_hash = excluded.password_hash,
           permissions_json = excluded.permissions_json,
           is_active = excluded.is_active,
           last_login_at = COALESCE(excluded.last_login_at, sub_admins.last_login_at),
           updated_at = excluded.updated_at`
      ).run(
        String(r.id),
        String(r.username),
        String(r.display_name || r.username),
        String(r.role_name || 'Staff'),
        String(r.password_hash),
        String(r.permissions_json || '[]'),
        r.is_active === false ? 0 : 1,
        r.last_login_at ? Number(r.last_login_at) : null,
        Number(r.created_at) || Date.now(),
        Number(r.updated_at) || Date.now()
      );
    }

    // Mirror any SQLite-only sub-admins up to Postgres
    const localRows = db.prepare(`SELECT * FROM sub_admins`).all() as any[];
    for (const lr of localRows) {
      if (!pgIds.has(String(lr.id))) {
        await pool.query(
          `INSERT INTO sub_admins (id, username, display_name, role_name, password_hash, permissions_json, is_active, last_login_at, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (id) DO NOTHING`,
          [
            String(lr.id),
            String(lr.username),
            String(lr.display_name),
            String(lr.role_name),
            String(lr.password_hash),
            String(lr.permissions_json || '[]'),
            Number(lr.is_active) === 1,
            lr.last_login_at ? Number(lr.last_login_at) : null,
            Number(lr.created_at) || Date.now(),
            Number(lr.updated_at) || Date.now(),
          ]
        ).catch(() => {});
      }
    }
  } catch (err) {
    console.warn('[SubAdmin] Postgres sync warning:', err);
  }
}

// =========================================================
// INSTANT IN-APP PUSH NOTIFICATIONS (SQLite + PostgreSQL)
// =========================================================
function parseStringArraySafe(raw: any): string[] {
  if (Array.isArray(raw)) return raw.map((x) => String(x || '').trim()).filter(Boolean);
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x || '').trim()).filter(Boolean);
    } catch {}
  }
  return [];
}

function parseMetaSafe(raw: any): Record<string, any> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {}
  }
  return {};
}

function normalizeUserIdentifiers(userId?: string, phone?: string): Set<string> {
  const set = new Set<string>();
  const add = (v?: string) => {
    const c = String(v || '').trim();
    if (!c) return;
    set.add(c);
    set.add(c.toLowerCase());
    const digits = c.replace(/\D/g, '');
    if (digits.length >= 10) {
      set.add(digits);
      set.add(digits.slice(-10));
    }
  };
  add(userId);
  add(phone);
  return set;
}

export async function createUserNotification(input: {
  targetUserId?: string;
  category?: NotificationCategory;
  title: string;
  message: string;
  actionTab?: string;
  meta?: Record<string, any>;
}): Promise<UserNotificationItem> {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const id = `notif_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const targetUserId = String(input.targetUserId || 'ALL').trim() || 'ALL';
  const category = (input.category || 'system') as NotificationCategory;
  const title = String(input.title || '').trim().slice(0, 140);
  const message = String(input.message || '').trim().slice(0, 600);
  const actionTab = String(input.actionTab || '').trim().slice(0, 40);
  const metaJson = JSON.stringify(input.meta || {});
  const createdAt = Date.now();

  if (!title || !message) {
    throw new Error('Notification title and message are required.');
  }

  db.prepare(
    `INSERT INTO user_notifications (id, target_user_id, category, title, message, action_tab, meta_json, read_by_json, dismissed_by_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, '[]', '[]', ?)`
  ).run(id, targetUserId, category, title, message, actionTab, metaJson, createdAt);

  if (isSqlConfigured && pool) {
    try {
      await pool.query(
        `INSERT INTO user_notifications (id, target_user_id, category, title, message, action_tab, meta_json, read_by_json, dismissed_by_json, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'[]','[]',$8)
         ON CONFLICT (id) DO NOTHING`,
        [id, targetUserId, category, title, message, actionTab, metaJson, createdAt]
      );
    } catch (err) {
      console.warn('[Notifications] PostgreSQL insert mirror failed:', err);
    }
  }

  const createdItem: UserNotificationItem = {
    id,
    targetUserId,
    category,
    title,
    message,
    actionTab: actionTab || undefined,
    isRead: false,
    createdAt,
    meta: input.meta || {},
  };

  for (const listener of notificationPushListeners) {
    try {
      listener(createdItem);
    } catch {}
  }

  return createdItem;
}

const notificationPushListeners = new Set<(item: UserNotificationItem) => void>();

export function registerNotificationPushListener(
  fn: (item: UserNotificationItem) => void
): () => void {
  notificationPushListeners.add(fn);
  return () => {
    notificationPushListeners.delete(fn);
  };
}

export function listNotificationsForUser(
  userId?: string,
  phone?: string,
  limit = 60
): { notifications: UserNotificationItem[]; unreadCount: number } {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const idSet = normalizeUserIdentifiers(userId, phone);
  const rows = db
    .prepare(`SELECT * FROM user_notifications ORDER BY created_at DESC LIMIT 250`)
    .all() as any[];

  const matched: UserNotificationItem[] = [];
  for (const r of rows) {
    const target = String(r.target_user_id || 'ALL').trim();
    const targetUpper = target.toUpperCase();
    const targetDigits = target.replace(/\D/g, '').slice(-10);
    const isForUser =
      targetUpper === 'ALL' ||
      idSet.has(target) ||
      idSet.has(target.toLowerCase()) ||
      (targetDigits.length === 10 && idSet.has(targetDigits));

    if (!isForUser) continue;

    const dismissedBy = parseStringArraySafe(r.dismissed_by_json);
    const isDismissed = dismissedBy.some((k) => idSet.has(k) || idSet.has(k.toLowerCase()));
    if (isDismissed) continue;

    const readBy = parseStringArraySafe(r.read_by_json);
    const isRead = readBy.some((k) => idSet.has(k) || idSet.has(k.toLowerCase()));

    matched.push({
      id: String(r.id),
      targetUserId: target,
      category: (String(r.category || 'system') as NotificationCategory),
      title: String(r.title || ''),
      message: String(r.message || ''),
      actionTab: r.action_tab ? String(r.action_tab) : undefined,
      isRead,
      createdAt: Number(r.created_at) || Date.now(),
      meta: parseMetaSafe(r.meta_json),
    });

    if (matched.length >= limit) break;
  }

  const unreadCount = matched.filter((n) => !n.isRead).length;
  return { notifications: matched, unreadCount };
}

export function listAllNotificationsForAdmin(limit = 100): Array<UserNotificationItem & { readCount: number }> {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const rows = db
    .prepare(`SELECT * FROM user_notifications ORDER BY created_at DESC LIMIT ?`)
    .all(Math.max(1, Math.min(300, Number(limit) || 100))) as any[];

  return rows.map((r) => {
    const readBy = parseStringArraySafe(r.read_by_json);
    return {
      id: String(r.id),
      targetUserId: String(r.target_user_id || 'ALL'),
      category: String(r.category || 'system') as NotificationCategory,
      title: String(r.title || ''),
      message: String(r.message || ''),
      actionTab: r.action_tab ? String(r.action_tab) : undefined,
      isRead: readBy.length > 0,
      readCount: readBy.length,
      createdAt: Number(r.created_at) || Date.now(),
      meta: parseMetaSafe(r.meta_json),
    };
  });
}

export async function markNotificationsReadForUser(
  userKey: string,
  options: { notificationId?: string; markAll?: boolean; phone?: string }
): Promise<number> {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const cleanKey = String(userKey || options.phone || '').trim();
  if (!cleanKey) return 0;

  const idSet = normalizeUserIdentifiers(cleanKey, options.phone);
  const rows = options.markAll
    ? (db.prepare(`SELECT id, target_user_id, read_by_json FROM user_notifications ORDER BY created_at DESC LIMIT 250`).all() as any[])
    : options.notificationId
    ? (db.prepare(`SELECT id, target_user_id, read_by_json FROM user_notifications WHERE id = ?`).all(String(options.notificationId).trim()) as any[])
    : [];

  let updated = 0;
  for (const r of rows) {
    const target = String(r.target_user_id || 'ALL').trim();
    const targetDigits = target.replace(/\D/g, '').slice(-10);
    const isForUser =
      target.toUpperCase() === 'ALL' ||
      idSet.has(target) ||
      idSet.has(target.toLowerCase()) ||
      (targetDigits.length === 10 && idSet.has(targetDigits));
    if (!isForUser) continue;

    const readBy = parseStringArraySafe(r.read_by_json);
    if (readBy.some((k) => idSet.has(k) || idSet.has(k.toLowerCase()))) continue;

    readBy.push(cleanKey);
    const nextJson = JSON.stringify(readBy);
    db.prepare(`UPDATE user_notifications SET read_by_json = ? WHERE id = ?`).run(nextJson, String(r.id));
    if (isSqlConfigured && pool) {
      await pool.query(`UPDATE user_notifications SET read_by_json = $1 WHERE id = $2`, [nextJson, String(r.id)]).catch(() => {});
    }
    updated++;
  }
  return updated;
}

export async function dismissNotificationForUser(
  userKey: string,
  notificationId: string,
  phone?: string
): Promise<boolean> {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const cleanKey = String(userKey || phone || '').trim();
  const cleanId = String(notificationId || '').trim();
  if (!cleanKey || !cleanId) return false;

  const row = db.prepare(`SELECT id, dismissed_by_json FROM user_notifications WHERE id = ?`).get(cleanId) as any;
  if (!row) return false;
  const dismissedBy = parseStringArraySafe(row.dismissed_by_json);
  if (!dismissedBy.includes(cleanKey)) {
    dismissedBy.push(cleanKey);
    const nextJson = JSON.stringify(dismissedBy);
    db.prepare(`UPDATE user_notifications SET dismissed_by_json = ? WHERE id = ?`).run(nextJson, cleanId);
    if (isSqlConfigured && pool) {
      await pool.query(`UPDATE user_notifications SET dismissed_by_json = $1 WHERE id = $2`, [nextJson, cleanId]).catch(() => {});
    }
  }
  return true;
}

export async function deleteAdminNotification(notificationId: string): Promise<boolean> {
  initSubAdminAndNotificationTables();
  const db = getSqliteDb();
  const cleanId = String(notificationId || '').trim();
  const res = db.prepare(`DELETE FROM user_notifications WHERE id = ?`).run(cleanId);
  if (isSqlConfigured && pool) {
    await pool.query(`DELETE FROM user_notifications WHERE id = $1`, [cleanId]).catch(() => {});
  }
  return Number(res.changes || 0) > 0;
}

export async function syncNotificationsWithPostgres(): Promise<void> {
  initSubAdminAndNotificationTables();
  if (!isSqlConfigured || !pool) return;
  try {
    const pgRes = await pool.query(`SELECT * FROM user_notifications ORDER BY created_at DESC LIMIT 300`);
    const db = getSqliteDb();
    const pgIds = new Set<string>();
    for (const r of pgRes.rows || []) {
      pgIds.add(String(r.id));
      db.prepare(
        `INSERT INTO user_notifications (id, target_user_id, category, title, message, action_tab, meta_json, read_by_json, dismissed_by_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           read_by_json = excluded.read_by_json,
           dismissed_by_json = excluded.dismissed_by_json`
      ).run(
        String(r.id),
        String(r.target_user_id || 'ALL'),
        String(r.category || 'system'),
        String(r.title || ''),
        String(r.message || ''),
        String(r.action_tab || ''),
        String(r.meta_json || '{}'),
        String(r.read_by_json || '[]'),
        String(r.dismissed_by_json || '[]'),
        Number(r.created_at) || Date.now()
      );
    }

    const localRows = db.prepare(`SELECT * FROM user_notifications ORDER BY created_at DESC LIMIT 200`).all() as any[];
    for (const lr of localRows) {
      if (!pgIds.has(String(lr.id))) {
        await pool.query(
          `INSERT INTO user_notifications (id, target_user_id, category, title, message, action_tab, meta_json, read_by_json, dismissed_by_json, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (id) DO NOTHING`,
          [
            String(lr.id),
            String(lr.target_user_id || 'ALL'),
            String(lr.category || 'system'),
            String(lr.title || ''),
            String(lr.message || ''),
            String(lr.action_tab || ''),
            String(lr.meta_json || '{}'),
            String(lr.read_by_json || '[]'),
            String(lr.dismissed_by_json || '[]'),
            Number(lr.created_at) || Date.now(),
          ]
        ).catch(() => {});
      }
    }
  } catch (err) {
    console.warn('[Notifications] Postgres sync warning:', err);
  }
}
