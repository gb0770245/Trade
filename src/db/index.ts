import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

// Add global connection pool caching to persist across hot-reloads
declare global {
  var _postgresPool: Pool | undefined;
}

const getDatabaseUrl = (): string => {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.Key?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    ''
  );
};

export const isSqlConfigured = Boolean(
  (getDatabaseUrl() !== '') ||
  (process.env.SQL_HOST &&
    process.env.SQL_HOST.trim() !== '' &&
    process.env.SQL_DB_NAME &&
    process.env.SQL_DB_NAME.trim() !== '')
);

// Function to create or retrieve the connection pool.
export const createPool = () => {
  if (!global._postgresPool) {
    const dbUrl = getDatabaseUrl();
    if (dbUrl !== '') {
      const isLocal = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1');
      global._postgresPool = new Pool({
        connectionString: dbUrl,
        ssl: isLocal ? false : { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else {
      const isSsl = process.env.SQL_SSL === 'true' || Boolean(process.env.SQL_HOST && !process.env.SQL_HOST.includes('localhost'));
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        user: process.env.SQL_USER || process.env.SQL_ADMIN_USER,
        password: process.env.SQL_PASSWORD || process.env.SQL_ADMIN_PASSWORD,
        database: process.env.SQL_DB_NAME,
        port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
        ssl: isSsl ? { rejectUnauthorized: false } : false,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    }

    // Prevent unhandled pool-level errors from crashing the application
    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

// Ensure transactions table + all columns + archive safety table exist independently (never rolled back by unrelated tables)
export async function ensureTransactionsSchemaSafe(): Promise<void> {
  if (!isSqlConfigured) return;
  const currentPool = createPool();
  const txStatements = [
    `CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL,
      title TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      created_at BIGINT,
      status TEXT NOT NULL DEFAULT 'completed',
      reference_no TEXT NOT NULL,
      payment_method TEXT,
      fee_amount DOUBLE PRECISION DEFAULT 0,
      net_amount DOUBLE PRECISION DEFAULT 0,
      bank_details JSONB,
      balance_after DOUBLE PRECISION,
      recharge_balance_after DOUBLE PRECISION,
      withdrawal_balance_after DOUBLE PRECISION
    )`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS created_at BIGINT`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payment_method TEXT`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS fee_amount DOUBLE PRECISION DEFAULT 0`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS net_amount DOUBLE PRECISION DEFAULT 0`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS bank_details JSONB`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS balance_after DOUBLE PRECISION`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS recharge_balance_after DOUBLE PRECISION`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS withdrawal_balance_after DOUBLE PRECISION`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS utr_number TEXT`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS reject_reason TEXT`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS updated_at TEXT`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS phone TEXT`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS tx_uid TEXT`,
    `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS meta_json JSONB`,
    `CREATE INDEX IF NOT EXISTS idx_pg_transactions_user_id ON transactions(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_transactions_type ON transactions(type)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_transactions_ref ON transactions(reference_no)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_transactions_created_at ON transactions(created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS transactions_archive (
      archive_id SERIAL PRIMARY KEY,
      original_id TEXT,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount DOUBLE PRECISION NOT NULL DEFAULT 0,
      title TEXT NOT NULL DEFAULT '',
      timestamp TEXT NOT NULL DEFAULT '',
      created_at BIGINT,
      status TEXT NOT NULL DEFAULT 'completed',
      reference_no TEXT NOT NULL DEFAULT '',
      payment_method TEXT,
      fee_amount DOUBLE PRECISION DEFAULT 0,
      net_amount DOUBLE PRECISION DEFAULT 0,
      bank_details JSONB,
      balance_after DOUBLE PRECISION,
      recharge_balance_after DOUBLE PRECISION,
      withdrawal_balance_after DOUBLE PRECISION,
      utr_number TEXT,
      reject_reason TEXT,
      phone TEXT,
      raw_json JSONB,
      archived_at TIMESTAMP DEFAULT NOW()
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pg_tx_archive_type ON transactions_archive(type)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_tx_archive_ref ON transactions_archive(reference_no)`,
  ];

  for (const stmt of txStatements) {
    try {
      await currentPool.query(stmt);
    } catch (err: any) {
      console.warn('[PostgreSQL Transactions Schema] Non-fatal DDL note:', err?.message || err);
    }
  }
}

// Auto-initialize PostgreSQL tables if connected (each DDL block runs independently so one failure NEVER rolls back other tables!)
export async function initPostgresSchema() {
  if (!isSqlConfigured) return;
  const currentPool = createPool();

  const statements: string[] = [
    `CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      uid TEXT NOT NULL UNIQUE,
      phone TEXT,
      password TEXT,
      nickname TEXT,
      avatar TEXT DEFAULT 'HD',
      invitation_code TEXT,
      invited_by TEXT,
      inviter_name TEXT,
      inviter_id TEXT,
      recharge_balance DOUBLE PRECISION DEFAULT 0,
      withdrawal_balance DOUBLE PRECISION DEFAULT 0,
      product_revenue DOUBLE PRECISION DEFAULT 0,
      vip_level INTEGER DEFAULT 0,
      total_invested DOUBLE PRECISION DEFAULT 0,
      check_in_streak INTEGER DEFAULT 0,
      last_check_in_date TEXT,
      spin_chances INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active',
      role TEXT DEFAULT 'user',
      total_referrals INTEGER DEFAULT 0,
      total_commission_earned DOUBLE PRECISION DEFAULT 0,
      bank_details JSONB,
      is_explicit_zero_reset BOOLEAN DEFAULT FALSE,
      explicit_zero_wallets JSONB,
      balance_updated_at TEXT,
      updated_at TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_explicit_zero_reset BOOLEAN DEFAULT FALSE`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS explicit_zero_wallets JSONB`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS balance_updated_at TEXT`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TEXT`,
    `CREATE TABLE IF NOT EXISTS investment_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      price DOUBLE PRECISION NOT NULL,
      daily_earnings DOUBLE PRECISION NOT NULL,
      total_revenue DOUBLE PRECISION NOT NULL,
      cycle_days INTEGER NOT NULL,
      days_elapsed INTEGER NOT NULL DEFAULT 0,
      total_accrued DOUBLE PRECISION NOT NULL DEFAULT 0,
      purchase_date TEXT NOT NULL,
      last_claim_date TEXT,
      purchase_timestamp BIGINT,
      last_claim_timestamp BIGINT,
      next_claim_timestamp BIGINT,
      status TEXT NOT NULL DEFAULT 'active',
      user_phone TEXT,
      user_nickname TEXT,
      admin_note TEXT,
      pause_reason TEXT,
      approved_at TEXT,
      cancelled_at TEXT,
      refund_amount DOUBLE PRECISION DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS ecommerce_orders (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      order_number TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      price DOUBLE PRECISION NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      shipping_address JSONB,
      payment_method TEXT,
      payment_id TEXT,
      status TEXT NOT NULL DEFAULT 'confirmed',
      tracking_number TEXT,
      courier_partner TEXT,
      created_at TEXT,
      estimated_delivery TEXT,
      invoice_number TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS platform_settings (
      id SERIAL PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      value JSONB NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title TEXT,
      price DOUBLE PRECISION NOT NULL,
      daily_earnings DOUBLE PRECISION NOT NULL,
      total_revenue DOUBLE PRECISION NOT NULL,
      cycle_days INTEGER NOT NULL,
      category TEXT DEFAULT 'solar',
      image TEXT,
      min_vip INTEGER DEFAULT 0,
      stock INTEGER DEFAULT 999,
      is_hot BOOLEAN DEFAULT FALSE,
      is_popular BOOLEAN DEFAULT FALSE,
      sold_count INTEGER DEFAULT 0,
      description TEXT,
      specs JSONB,
      updated_at_ms BIGINT,
      created_at TIMESTAMP DEFAULT NOW()
    )`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at_ms BIGINT`,
    `CREATE TABLE IF NOT EXISTS shop_products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'General',
      price_inr DOUBLE PRECISION NOT NULL,
      price_usd DOUBLE PRECISION NOT NULL,
      mrp_inr DOUBLE PRECISION DEFAULT 0,
      image_url TEXT DEFAULT '',
      images_json TEXT DEFAULT '[]',
      stock INTEGER DEFAULT 100,
      is_active BOOLEAN DEFAULT TRUE,
      cod_enabled BOOLEAN DEFAULT TRUE,
      badge TEXT DEFAULT '',
      created_at BIGINT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pg_shop_products_active ON shop_products(is_active)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_shop_products_created ON shop_products(created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS promo_codes (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      amount DOUBLE PRECISION NOT NULL,
      max_uses INTEGER DEFAULT 1,
      used_count INTEGER DEFAULT 0,
      used_by JSONB,
      expires_at TEXT,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS notices (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      tag TEXT DEFAULT 'Official',
      date TEXT,
      is_important BOOLEAN DEFAULT FALSE,
      attachments_json TEXT DEFAULT '[]',
      is_active BOOLEAN DEFAULT TRUE,
      priority INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    )`,
    `ALTER TABLE notices ADD COLUMN IF NOT EXISTS tag TEXT DEFAULT 'Official'`,
    `ALTER TABLE notices ADD COLUMN IF NOT EXISTS is_important BOOLEAN DEFAULT FALSE`,
    `ALTER TABLE notices ADD COLUMN IF NOT EXISTS attachments_json TEXT DEFAULT '[]'`,
    `CREATE TABLE IF NOT EXISTS user_security_events (
      id SERIAL PRIMARY KEY,
      event_uid TEXT UNIQUE,
      user_id TEXT NOT NULL,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      event_type TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      device_id TEXT DEFAULT '',
      device_fingerprint TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      meta_json TEXT DEFAULT '{}',
      created_at BIGINT NOT NULL
    )`,
    `ALTER TABLE user_security_events ADD COLUMN IF NOT EXISTS event_uid TEXT`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_pg_sec_events_uid ON user_security_events(event_uid)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_sec_events_user ON user_security_events(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_sec_events_ip ON user_security_events(ip_address)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_sec_events_created ON user_security_events(created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS master_admin_auth (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      updated_at BIGINT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sub_admins (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role_name TEXT NOT NULL DEFAULT 'Staff',
      password_hash TEXT NOT NULL,
      permissions_json TEXT NOT NULL DEFAULT '[]',
      is_active BOOLEAN DEFAULT TRUE,
      last_login_at BIGINT,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_pg_sub_admins_username ON sub_admins(username)`,
    `CREATE TABLE IF NOT EXISTS user_notifications (
      id TEXT PRIMARY KEY,
      target_user_id TEXT NOT NULL DEFAULT 'ALL',
      category TEXT NOT NULL DEFAULT 'system',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      action_tab TEXT DEFAULT '',
      meta_json TEXT DEFAULT '{}',
      read_by_json TEXT DEFAULT '[]',
      dismissed_by_json TEXT DEFAULT '[]',
      created_at BIGINT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pg_user_notifs_target ON user_notifications(target_user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_user_notifs_created ON user_notifications(created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS user_live_presence (
      user_id TEXT PRIMARY KEY,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      current_ip TEXT NOT NULL DEFAULT 'unknown',
      ip_subnet TEXT DEFAULT '',
      previous_ip TEXT DEFAULT '',
      is_proxy_suspected BOOLEAN NOT NULL DEFAULT FALSE,
      ip_source TEXT DEFAULT '',
      device_id TEXT DEFAULT '',
      device_fingerprint TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      active_screen TEXT DEFAULT 'home',
      ip_changes_24h INTEGER NOT NULL DEFAULT 0,
      last_seen_at BIGINT NOT NULL,
      first_seen_at BIGINT NOT NULL,
      latitude DOUBLE PRECISION DEFAULT NULL,
      longitude DOUBLE PRECISION DEFAULT NULL,
      location_accuracy DOUBLE PRECISION DEFAULT NULL,
      location_address TEXT DEFAULT '',
      location_permission TEXT DEFAULT 'unknown',
      location_updated_at BIGINT NOT NULL DEFAULT 0
    )`,
    `ALTER TABLE user_live_presence ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION DEFAULT NULL`,
    `ALTER TABLE user_live_presence ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION DEFAULT NULL`,
    `ALTER TABLE user_live_presence ADD COLUMN IF NOT EXISTS location_accuracy DOUBLE PRECISION DEFAULT NULL`,
    `ALTER TABLE user_live_presence ADD COLUMN IF NOT EXISTS location_address TEXT DEFAULT ''`,
    `ALTER TABLE user_live_presence ADD COLUMN IF NOT EXISTS location_permission TEXT DEFAULT 'unknown'`,
    `ALTER TABLE user_live_presence ADD COLUMN IF NOT EXISTS location_updated_at BIGINT NOT NULL DEFAULT 0`,
    `CREATE INDEX IF NOT EXISTS idx_pg_live_presence_seen ON user_live_presence(last_seen_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_live_presence_ip ON user_live_presence(current_ip)`,
    `CREATE TABLE IF NOT EXISTS blocked_ips (
      ip_address TEXT PRIMARY KEY,
      reason TEXT NOT NULL DEFAULT 'Blocked by Admin',
      blocked_by TEXT NOT NULL DEFAULT 'Admin',
      created_at BIGINT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pg_blocked_ips_created ON blocked_ips(created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS user_kyc (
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
      submitted_at BIGINT NOT NULL,
      reviewed_at BIGINT DEFAULT 0,
      updated_at TEXT NOT NULL
    )`,
    `ALTER TABLE user_kyc ADD COLUMN IF NOT EXISTS live_selfie_image TEXT DEFAULT ''`,
    `CREATE INDEX IF NOT EXISTS idx_pg_user_kyc_phone ON user_kyc(user_phone)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_user_kyc_status ON user_kyc(status)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_user_kyc_submitted ON user_kyc(submitted_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_user_kyc_aadhaar ON user_kyc(aadhaar_number)`,
    `CREATE TABLE IF NOT EXISTS support_tickets (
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
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      resolved_at BIGINT DEFAULT 0
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pg_support_tickets_user_id ON support_tickets(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_support_tickets_user_phone ON support_tickets(user_phone)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_support_tickets_status ON support_tickets(status)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_support_tickets_created ON support_tickets(created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS support_media_files (
      filename TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS live_ads (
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
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pg_live_ads_active ON live_ads(is_active, priority DESC, updated_at DESC)`,
    `CREATE TABLE IF NOT EXISTS ad_events (
      id SERIAL PRIMARY KEY,
      event_uid TEXT UNIQUE NOT NULL,
      ad_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      placement TEXT NOT NULL DEFAULT 'home',
      source TEXT NOT NULL DEFAULT 'sponsored',
      user_id TEXT NOT NULL DEFAULT '',
      created_at BIGINT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_pg_ad_events_created ON ad_events(created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_ad_events_ad_id ON ad_events(ad_id)`,
    `CREATE INDEX IF NOT EXISTS idx_pg_ad_events_type ON ad_events(event_type)`,
  ];

  // Run transactions schema FIRST and independently
  await ensureTransactionsSchemaSafe();

  for (const stmt of statements) {
    try {
      await currentPool.query(stmt);
    } catch (err: any) {
      console.warn('[PostgreSQL] Schema statement note:', err?.message || err);
    }
  }
  console.log('[PostgreSQL] Database schema tables verified and ready.');
}

// Create or retrieve the pool instance.
export const pool = createPool();

// Initialize Drizzle with the pool and schema.
export const db = drizzle(pool, { schema });

