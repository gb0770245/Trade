import * as webpushMod from 'web-push';
import { getSqliteDb } from './sqliteOrders.ts';

const webpush = ((webpushMod as any).default || webpushMod) as typeof webpushMod;

export interface StoredPushSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId: string;
  userPhone: string;
  userAgent: string;
  createdAt: number;
  updatedAt: number;
}

export interface VapidKeyPair {
  publicKey: string;
  privateKey: string;
  subject: string;
}

let pushTablesReady = false;

export function initSqlitePushTables(): void {
  if (pushTablesReady) return;
  const db = getSqliteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS push_vapid_keys (
      id TEXT PRIMARY KEY,
      public_key TEXT NOT NULL,
      private_key TEXT NOT NULL,
      subject TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint TEXT PRIMARY KEY,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_id TEXT DEFAULT '',
      user_phone TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_push_subs_user ON push_subscriptions(user_id);
  `);
  pushTablesReady = true;
}

export function getOrCreateVapidKeys(): VapidKeyPair {
  initSqlitePushTables();

  const envPub = String(process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = String(process.env.VAPID_PRIVATE_KEY || '').trim();
  const envSubject = String(process.env.VAPID_SUBJECT || 'mailto:care@nexa-ai.shop').trim();

  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv, subject: envSubject };
  }

  const db = getSqliteDb();
  const existing = db
    .prepare(`SELECT public_key, private_key, subject FROM push_vapid_keys WHERE id = 'default'`)
    .get() as { public_key: string; private_key: string; subject: string } | undefined;

  if (existing && existing.public_key && existing.private_key) {
    return {
      publicKey: existing.public_key,
      privateKey: existing.private_key,
      subject: existing.subject || envSubject,
    };
  }

  const generated = webpush.generateVAPIDKeys();
  db.prepare(
    `INSERT OR REPLACE INTO push_vapid_keys (id, public_key, private_key, subject, created_at)
     VALUES ('default', ?, ?, ?, ?)`
  ).run(generated.publicKey, generated.privateKey, envSubject, Date.now());

  return {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject,
  };
}

export function upsertPushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId?: string;
  userPhone?: string;
  userAgent?: string;
}): StoredPushSubscription {
  initSqlitePushTables();
  const db = getSqliteDb();

  const endpoint = String(input.endpoint || '').trim();
  const p256dh = String(input.p256dh || '').trim();
  const auth = String(input.auth || '').trim();
  const userId = String(input.userId || '').trim().slice(0, 80);
  const userPhone = String(input.userPhone || '').replace(/\D/g, '').slice(-10);
  const userAgent = String(input.userAgent || '').trim().slice(0, 220);
  const now = Date.now();

  db.prepare(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_id, user_phone, user_agent, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       user_id = CASE WHEN excluded.user_id != '' THEN excluded.user_id ELSE push_subscriptions.user_id END,
       user_phone = CASE WHEN excluded.user_phone != '' THEN excluded.user_phone ELSE push_subscriptions.user_phone END,
       user_agent = excluded.user_agent,
       updated_at = excluded.updated_at`
  ).run(endpoint, p256dh, auth, userId, userPhone, userAgent, now, now);

  return {
    endpoint,
    p256dh,
    auth,
    userId,
    userPhone,
    userAgent,
    createdAt: now,
    updatedAt: now,
  };
}

export function removePushSubscription(endpoint: string): boolean {
  initSqlitePushTables();
  const db = getSqliteDb();
  const res = db
    .prepare(`DELETE FROM push_subscriptions WHERE endpoint = ?`)
    .run(String(endpoint || '').trim());
  return res.changes > 0;
}

export function getAllPushSubscriptions(): StoredPushSubscription[] {
  initSqlitePushTables();
  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT endpoint, p256dh, auth, user_id, user_phone, user_agent, created_at, updated_at
       FROM push_subscriptions
       ORDER BY updated_at DESC`
    )
    .all() as any[];

  return rows.map((r) => ({
    endpoint: String(r.endpoint),
    p256dh: String(r.p256dh),
    auth: String(r.auth),
    userId: String(r.user_id || ''),
    userPhone: String(r.user_phone || ''),
    userAgent: String(r.user_agent || ''),
    createdAt: Number(r.created_at || 0),
    updatedAt: Number(r.updated_at || 0),
  }));
}

export function getPushSubscriptionCount(): number {
  initSqlitePushTables();
  const db = getSqliteDb();
  const row = db.prepare(`SELECT COUNT(*) AS cnt FROM push_subscriptions`).get() as { cnt: number };
  return Number(row?.cnt || 0);
}
