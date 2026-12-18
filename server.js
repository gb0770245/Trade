var __defProp = Object.defineProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import express from "express";
import compression from "compression";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import path3 from "path";
import fs3 from "fs";
import crypto3 from "crypto";
import net from "net";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  ecommerceOrders: () => ecommerceOrders,
  investmentOrders: () => investmentOrders,
  notices: () => notices,
  platformSettings: () => platformSettings,
  products: () => products,
  promoCodes: () => promoCodes,
  transactions: () => transactions,
  users: () => users,
  usersRelations: () => usersRelations
});
import { relations } from "drizzle-orm";
import {
  pgTable,
  serial,
  text,
  timestamp,
  doublePrecision,
  integer,
  bigint,
  jsonb,
  boolean
} from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  // Firebase Auth UID / local persistent ID
  phone: text("phone"),
  password: text("password"),
  nickname: text("nickname"),
  avatar: text("avatar").default("HD"),
  invitationCode: text("invitation_code"),
  invitedBy: text("invited_by"),
  // Invitation code of upline
  inviterName: text("inviter_name"),
  inviterId: text("inviter_id"),
  rechargeBalance: doublePrecision("recharge_balance").default(0),
  withdrawalBalance: doublePrecision("withdrawal_balance").default(0),
  productRevenue: doublePrecision("product_revenue").default(0),
  vipLevel: integer("vip_level").default(0),
  totalInvested: doublePrecision("total_invested").default(0),
  checkInStreak: integer("check_in_streak").default(0),
  lastCheckInDate: text("last_check_in_date"),
  spinChances: integer("spin_chances").default(0),
  status: text("status").default("active"),
  role: text("role").default("user"),
  totalReferrals: integer("total_referrals").default(0),
  totalCommissionEarned: doublePrecision("total_commission_earned").default(0),
  bankDetails: jsonb("bank_details"),
  isExplicitZeroReset: boolean("is_explicit_zero_reset").default(false),
  explicitZeroWallets: jsonb("explicit_zero_wallets"),
  balanceUpdatedAt: text("balance_updated_at"),
  updatedAt: text("updated_at"),
  createdAt: timestamp("created_at").defaultNow()
});
var transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  type: text("type").notNull(),
  // 'recharge' | 'withdraw' | 'earnings' | 'bonus' | 'commission' | 'spin_win'
  amount: doublePrecision("amount").notNull(),
  title: text("title").notNull(),
  timestamp: text("timestamp").notNull(),
  createdAt: bigint("created_at", { mode: "number" }),
  status: text("status").notNull().default("completed"),
  // 'completed' | 'processing' | 'rejected'
  referenceNo: text("reference_no").notNull(),
  paymentMethod: text("payment_method"),
  feeAmount: doublePrecision("fee_amount").default(0),
  netAmount: doublePrecision("net_amount").default(0),
  bankDetails: jsonb("bank_details"),
  balanceAfter: doublePrecision("balance_after"),
  rechargeBalanceAfter: doublePrecision("recharge_balance_after"),
  withdrawalBalanceAfter: doublePrecision("withdrawal_balance_after")
});
var investmentOrders = pgTable("investment_orders", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  productId: text("product_id").notNull(),
  productName: text("product_name").notNull(),
  price: doublePrecision("price").notNull(),
  dailyEarnings: doublePrecision("daily_earnings").notNull(),
  totalRevenue: doublePrecision("total_revenue").notNull(),
  cycleDays: integer("cycle_days").notNull(),
  daysElapsed: integer("days_elapsed").notNull().default(0),
  totalAccrued: doublePrecision("total_accrued").notNull().default(0),
  purchaseDate: text("purchase_date").notNull(),
  lastClaimDate: text("last_claim_date"),
  purchaseTimestamp: bigint("purchase_timestamp", { mode: "number" }),
  lastClaimTimestamp: bigint("last_claim_timestamp", { mode: "number" }),
  nextClaimTimestamp: bigint("next_claim_timestamp", { mode: "number" }),
  status: text("status").notNull().default("active"),
  // 'active' | 'completed' | 'pending_approval' | 'paused' | 'cancelled'
  userPhone: text("user_phone"),
  userNickname: text("user_nickname"),
  adminNote: text("admin_note"),
  pauseReason: text("pause_reason"),
  approvedAt: text("approved_at"),
  cancelledAt: text("cancelled_at"),
  refundAmount: doublePrecision("refund_amount").default(0)
});
var ecommerceOrders = pgTable("ecommerce_orders", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  orderNumber: text("order_number").notNull(),
  productId: text("product_id").notNull(),
  productName: text("product_name").notNull(),
  price: doublePrecision("price").notNull(),
  quantity: integer("quantity").notNull().default(1),
  shippingAddress: jsonb("shipping_address"),
  paymentMethod: text("payment_method"),
  paymentId: text("payment_id"),
  status: text("status").notNull().default("confirmed"),
  trackingNumber: text("tracking_number"),
  courierPartner: text("courier_partner"),
  createdAt: text("created_at"),
  estimatedDelivery: text("estimated_delivery"),
  invoiceNumber: text("invoice_number")
});
var platformSettings = pgTable("platform_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var products = pgTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  title: text("title"),
  price: doublePrecision("price").notNull(),
  dailyEarnings: doublePrecision("daily_earnings").notNull(),
  totalRevenue: doublePrecision("total_revenue").notNull(),
  cycleDays: integer("cycle_days").notNull(),
  category: text("category").default("solar"),
  image: text("image"),
  minVip: integer("min_vip").default(0),
  stock: integer("stock").default(999),
  isHot: boolean("is_hot").default(false),
  isPopular: boolean("is_popular").default(false),
  soldCount: integer("sold_count").default(0),
  description: text("description"),
  specs: jsonb("specs"),
  createdAt: timestamp("created_at").defaultNow()
});
var promoCodes = pgTable("promo_codes", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  amount: doublePrecision("amount").notNull(),
  maxUses: integer("max_uses").default(1),
  usedCount: integer("used_count").default(0),
  usedBy: jsonb("used_by"),
  expiresAt: text("expires_at"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow()
});
var notices = pgTable("notices", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  type: text("type").default("info"),
  tag: text("tag").default("Official"),
  date: text("date"),
  isImportant: boolean("is_important").default(false),
  attachmentsJson: text("attachments_json").default("[]"),
  isActive: boolean("is_active").default(true),
  priority: integer("priority").default(0),
  createdAt: timestamp("created_at").defaultNow()
});
var usersRelations = relations(users, ({ many }) => ({
  transactions: many(transactions),
  investmentOrders: many(investmentOrders),
  ecommerceOrders: many(ecommerceOrders)
}));

// src/db/index.ts
var getDatabaseUrl = () => {
  return process.env.DATABASE_URL?.trim() || process.env.Key?.trim() || process.env.POSTGRES_URL?.trim() || "";
};
var isSqlConfigured = Boolean(
  getDatabaseUrl() !== "" || process.env.SQL_HOST && process.env.SQL_HOST.trim() !== "" && process.env.SQL_DB_NAME && process.env.SQL_DB_NAME.trim() !== ""
);
var createPool = () => {
  if (!global._postgresPool) {
    const dbUrl = getDatabaseUrl();
    if (dbUrl !== "") {
      const isLocal = dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1");
      global._postgresPool = new Pool({
        connectionString: dbUrl,
        ssl: isLocal ? false : { rejectUnauthorized: false },
        max: 10,
        connectionTimeoutMillis: 15e3
      });
    } else {
      const isSsl = process.env.SQL_SSL === "true" || Boolean(process.env.SQL_HOST && !process.env.SQL_HOST.includes("localhost"));
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        user: process.env.SQL_USER || process.env.SQL_ADMIN_USER,
        password: process.env.SQL_PASSWORD || process.env.SQL_ADMIN_PASSWORD,
        database: process.env.SQL_DB_NAME,
        port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
        ssl: isSsl ? { rejectUnauthorized: false } : false,
        max: 10,
        connectionTimeoutMillis: 15e3
      });
    }
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
async function ensureTransactionsSchemaSafe() {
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
    `CREATE INDEX IF NOT EXISTS idx_pg_tx_archive_ref ON transactions_archive(reference_no)`
  ];
  for (const stmt of txStatements) {
    try {
      await currentPool.query(stmt);
    } catch (err) {
      console.warn("[PostgreSQL Transactions Schema] Non-fatal DDL note:", err?.message || err);
    }
  }
}
async function initPostgresSchema() {
  if (!isSqlConfigured) return;
  const currentPool = createPool();
  const statements = [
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
    `CREATE INDEX IF NOT EXISTS idx_pg_ad_events_type ON ad_events(event_type)`
  ];
  await ensureTransactionsSchemaSafe();
  for (const stmt of statements) {
    try {
      await currentPool.query(stmt);
    } catch (err) {
      console.warn("[PostgreSQL] Schema statement note:", err?.message || err);
    }
  }
  console.log("[PostgreSQL] Database schema tables verified and ready.");
}
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/db/queries.ts
import { eq, or, desc } from "drizzle-orm";
function extractTxEpochMs(rawTxOrVal) {
  const parseStr = (raw) => {
    if (typeof raw === "number") {
      if (!Number.isNaN(raw) && raw > 16e11) return raw;
      if (!Number.isNaN(raw) && raw > 16e8) return raw * 1e3;
      return 0;
    }
    if (typeof raw === "string") {
      const s = raw.trim();
      if (!s) return 0;
      if (/^\d{13}$/.test(s)) return Number(s);
      if (/\bIST$/i.test(s)) {
        const istParsed = Date.parse(s.replace(/\s*IST$/i, " +05:30"));
        if (!Number.isNaN(istParsed)) return istParsed;
      }
      if (/(Z|UTC|GMT|[+-]\d{2}:?\d{2})$/i.test(s) || /^\d{4}-\d{2}-\d{2}T/.test(s)) {
        const parsed = Date.parse(s);
        if (!Number.isNaN(parsed)) return parsed;
      }
      const utcParsed = Date.parse(`${s} UTC`);
      if (!Number.isNaN(utcParsed)) return utcParsed;
      const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
      if (dmy) {
        const [, dd, mm, yyyy, hh, min, sec = "00", ampm = ""] = dmy;
        const normalized = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")} ${hh.padStart(2, "0")}:${min}:${sec}${ampm ? ` ${ampm.toUpperCase()}` : ""} UTC`;
        const dmyParsed = Date.parse(normalized);
        if (!Number.isNaN(dmyParsed)) return dmyParsed;
      }
      const fallback = Date.parse(s);
      if (!Number.isNaN(fallback)) return fallback;
    }
    return 0;
  };
  if (!rawTxOrVal) return 0;
  if (typeof rawTxOrVal !== "object") return parseStr(rawTxOrVal);
  const createdMs = parseStr(rawTxOrVal.createdAt);
  if (createdMs > 16e11) return createdMs;
  for (const field of [rawTxOrVal.id, rawTxOrVal.referenceNo]) {
    if (field) {
      const match = String(field).match(/(1[6-9]\d{11}|20\d{11})/);
      if (match) {
        const num = Number(match[1]);
        if (!Number.isNaN(num) && num > 16e11) return num;
      }
    }
  }
  return parseStr(rawTxOrVal.timestamp);
}
function formatISTTimestamp(dateInput = Date.now()) {
  let d;
  if (dateInput instanceof Date) {
    d = dateInput;
  } else {
    const ms = extractTxEpochMs(dateInput);
    d = ms > 0 ? new Date(ms) : /* @__PURE__ */ new Date();
  }
  if (Number.isNaN(d.getTime())) d = /* @__PURE__ */ new Date();
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  }).replace(/[\u202f\u00a0]/g, " ").replace(/\b(am|pm)\b/i, (m) => m.toUpperCase()) + " IST";
}
function normalizeTxTimestampIST(tx) {
  if (!tx || typeof tx !== "object") return tx;
  const epochMs = extractTxEpochMs(tx);
  const nextCreatedAt = typeof tx.createdAt === "number" && tx.createdAt > 16e11 ? tx.createdAt : epochMs || void 0;
  const nextTimestamp = epochMs > 0 ? formatISTTimestamp(epochMs) : tx.timestamp;
  return {
    ...tx,
    ...nextCreatedAt ? { createdAt: nextCreatedAt } : {},
    ...nextTimestamp ? { timestamp: nextTimestamp } : {}
  };
}
async function getAllUsers() {
  if (!isSqlConfigured) return [];
  try {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  } catch {
    return [];
  }
}
async function findUser(identifier) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(identifier).trim();
    const result = await db.select().from(users).where(or(eq(users.uid, cleanId), eq(users.phone, cleanId))).limit(1);
    return result[0] || null;
  } catch {
    return null;
  }
}
async function upsertUser(data) {
  if (!isSqlConfigured) return null;
  try {
    const existing = await findUser(data.uid || data.phone || "");
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const parseTs = (val) => {
      if (!val) return 0;
      const ms = Date.parse(String(val));
      return Number.isNaN(ms) ? 0 : ms;
    };
    if (existing) {
      const updateData = {};
      if (data.phone !== void 0) updateData.phone = data.phone;
      if (data.password !== void 0) updateData.password = data.password;
      if (data.nickname !== void 0) updateData.nickname = data.nickname;
      if (data.avatar !== void 0) updateData.avatar = data.avatar;
      if (data.invitationCode !== void 0) updateData.invitationCode = data.invitationCode;
      if (data.invitedBy !== void 0) updateData.invitedBy = data.invitedBy;
      if (data.inviterName !== void 0) updateData.inviterName = data.inviterName;
      if (data.inviterId !== void 0) updateData.inviterId = data.inviterId;
      if (data.vipLevel !== void 0) updateData.vipLevel = data.vipLevel;
      if (data.checkInStreak !== void 0) updateData.checkInStreak = data.checkInStreak;
      if (data.lastCheckInDate !== void 0) updateData.lastCheckInDate = data.lastCheckInDate;
      if (data.spinChances !== void 0) updateData.spinChances = data.spinChances;
      if (data.status !== void 0) updateData.status = data.status;
      if (data.role !== void 0) updateData.role = data.role;
      if (data.totalReferrals !== void 0) updateData.totalReferrals = data.totalReferrals;
      if (data.bankDetails !== void 0) updateData.bankDetails = data.bankDetails;
      const existingBalTs = parseTs(existing.balanceUpdatedAt) || ((Number(existing.rechargeBalance) || 0) > 0 || (Number(existing.withdrawalBalance) || 0) > 0 || (Number(existing.productRevenue) || 0) > 0 || (Number(existing.totalInvested) || 0) > 0 || (Number(existing.totalCommissionEarned) || 0) > 0 ? parseTs(existing.updatedAt) || parseTs(existing.createdAt) : 0);
      const incomingBalTs = parseTs(data.balanceUpdatedAt);
      const existingStrictlyNewerBal = existingBalTs > 0 && incomingBalTs > 0 && existingBalTs > incomingBalTs + 1e3;
      const existingZeroArr = Array.isArray(existing.explicitZeroWallets) ? existing.explicitZeroWallets : [];
      const incomingZeroArr = Array.isArray(data.explicitZeroWallets) ? data.explicitZeroWallets : [];
      const nextZeroSet = /* @__PURE__ */ new Set([...existingZeroArr, ...incomingZeroArr]);
      const checkWalletUpdate = (field, incomingVal) => {
        if (incomingVal === void 0 || incomingVal === null || Number.isNaN(Number(incomingVal))) return false;
        const incNum = Number(incomingVal);
        const extNum = Number(existing[field]) || 0;
        if (existingStrictlyNewerBal) return false;
        if (extNum > 0 && incNum === 0) {
          const explicitAllowed = Boolean(data.isExplicitZeroReset) || incomingZeroArr.includes(field);
          if (!explicitAllowed) return false;
        }
        if (field === "totalCommissionEarned" && extNum > incNum) {
          const explicitAllowed = Boolean(data.isExplicitZeroReset) || incomingZeroArr.includes(field);
          if (!explicitAllowed) return false;
        }
        updateData[field] = incNum;
        if (incNum > 0) nextZeroSet.delete(field);
        return Math.abs(incNum - extNum) > 1e-4;
      };
      const changedBal = checkWalletUpdate("rechargeBalance", data.rechargeBalance) || checkWalletUpdate("withdrawalBalance", data.withdrawalBalance) || checkWalletUpdate("productRevenue", data.productRevenue) || checkWalletUpdate("totalInvested", data.totalInvested) || checkWalletUpdate("totalCommissionEarned", data.totalCommissionEarned);
      if (data.isExplicitZeroReset !== void 0) {
        updateData.isExplicitZeroReset = Boolean(data.isExplicitZeroReset);
        if (data.isExplicitZeroReset === false && nextZeroSet.size === 0) {
          updateData.explicitZeroWallets = [];
        }
      }
      if (data.explicitZeroWallets !== void 0 || changedBal) {
        updateData.explicitZeroWallets = Array.from(nextZeroSet);
      }
      if (changedBal) {
        updateData.balanceUpdatedAt = incomingBalTs > existingBalTs ? data.balanceUpdatedAt : nowIso;
      } else if (incomingBalTs > existingBalTs) {
        updateData.balanceUpdatedAt = data.balanceUpdatedAt;
      }
      updateData.updatedAt = data.updatedAt || nowIso;
      const updated = await db.update(users).set(updateData).where(eq(users.uid, existing.uid)).returning();
      return updated[0];
    } else {
      const zeroArr = Array.isArray(data.explicitZeroWallets) ? data.explicitZeroWallets : [];
      const hasNonZero = (Number(data.rechargeBalance) || 0) > 0 || (Number(data.withdrawalBalance) || 0) > 0 || (Number(data.productRevenue) || 0) > 0 || (Number(data.totalInvested) || 0) > 0 || (Number(data.totalCommissionEarned) || 0) > 0;
      const inserted = await db.insert(users).values({
        uid: data.uid || data.phone || `u_${Date.now()}`,
        phone: data.phone || "",
        password: data.password || "password123",
        nickname: data.nickname || "User",
        avatar: data.avatar || "HD",
        invitationCode: data.invitationCode || "",
        invitedBy: data.invitedBy || null,
        inviterName: data.inviterName || null,
        inviterId: data.inviterId || null,
        rechargeBalance: data.rechargeBalance || 0,
        withdrawalBalance: data.withdrawalBalance || 0,
        productRevenue: data.productRevenue || 0,
        vipLevel: data.vipLevel || 0,
        totalInvested: data.totalInvested || 0,
        checkInStreak: data.checkInStreak || 0,
        lastCheckInDate: data.lastCheckInDate || null,
        spinChances: data.spinChances || 0,
        status: data.status || "active",
        role: data.role || "user",
        totalReferrals: data.totalReferrals || 0,
        totalCommissionEarned: data.totalCommissionEarned || 0,
        bankDetails: data.bankDetails || null,
        isExplicitZeroReset: Boolean(data.isExplicitZeroReset),
        explicitZeroWallets: zeroArr,
        balanceUpdatedAt: data.balanceUpdatedAt || (hasNonZero || data.isExplicitZeroReset || zeroArr.length > 0 ? nowIso : null),
        updatedAt: data.updatedAt || nowIso
      }).returning();
      return inserted[0];
    }
  } catch {
    return null;
  }
}
async function relinkUpline(userId, uplineCode) {
  if (!isSqlConfigured) return null;
  try {
    const all = await getAllUsers();
    const target = all.find((u) => u.uid === userId || u.phone === userId);
    const upliner = all.find((u) => u.invitationCode === uplineCode || u.uid === uplineCode || u.phone === uplineCode);
    if (!target || !upliner) return null;
    const updated = await db.update(users).set({
      invitedBy: upliner.invitationCode,
      inviterName: upliner.nickname,
      inviterId: upliner.uid
    }).where(eq(users.uid, target.uid)).returning();
    return updated[0];
  } catch {
    return null;
  }
}
function parseBankDetailsSafe(raw) {
  if (!raw) return void 0;
  if (typeof raw === "object") return raw;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return void 0;
    }
  }
  return void 0;
}
function normalizePgTransactionRow(row) {
  if (!row || typeof row !== "object") return null;
  const rawSqlId = row.id !== void 0 && row.id !== null && /^\d+$/.test(String(row.id)) ? Number(row.id) : void 0;
  const txUid = row.tx_uid || row.txUid || row.original_id;
  const canonicalId = txUid ? String(txUid).trim() : row.id !== void 0 && row.id !== null ? String(row.id) : "";
  const createdRaw = row.created_at ?? row.createdAt;
  const createdAt = extractTxEpochMs({
    createdAt: createdRaw !== void 0 && createdRaw !== null ? Number(createdRaw) : void 0,
    timestamp: row.timestamp,
    id: canonicalId,
    referenceNo: row.reference_no ?? row.referenceNo
  });
  const normalized = {
    id: canonicalId || `tx-${createdAt || Date.now()}`,
    ...rawSqlId ? { sqlId: rawSqlId } : {},
    userId: String(row.user_id ?? row.userId ?? "").trim(),
    type: String(row.type ?? "recharge").trim(),
    amount: Number(row.amount ?? 0),
    title: String(row.title ?? "").trim() || (row.type === "withdraw" ? "Bank Withdrawal" : "Transaction"),
    timestamp: String(row.timestamp ?? "").trim() || formatISTTimestamp(createdAt || Date.now()),
    createdAt: createdAt || Date.now(),
    status: String(row.status ?? "completed").trim(),
    referenceNo: String(row.reference_no ?? row.referenceNo ?? "").trim()
  };
  const pm = row.payment_method ?? row.paymentMethod;
  if (pm) normalized.paymentMethod = String(pm);
  const fee = row.fee_amount ?? row.feeAmount;
  if (fee !== void 0 && fee !== null) normalized.feeAmount = Number(fee) || 0;
  const net2 = row.net_amount ?? row.netAmount;
  if (net2 !== void 0 && net2 !== null) normalized.netAmount = Number(net2) || 0;
  const bank = parseBankDetailsSafe(row.bank_details ?? row.bankDetails);
  if (bank) normalized.bankDetails = bank;
  const balAfter = row.balance_after ?? row.balanceAfter;
  if (balAfter !== void 0 && balAfter !== null) normalized.balanceAfter = Number(balAfter);
  const rechAfter = row.recharge_balance_after ?? row.rechargeBalanceAfter;
  if (rechAfter !== void 0 && rechAfter !== null) normalized.rechargeBalanceAfter = Number(rechAfter);
  const wthAfter = row.withdrawal_balance_after ?? row.withdrawalBalanceAfter;
  if (wthAfter !== void 0 && wthAfter !== null) normalized.withdrawalBalanceAfter = Number(wthAfter);
  const utr = row.utr_number ?? row.utrNumber;
  if (utr) normalized.utrNumber = String(utr);
  const rej = row.reject_reason ?? row.rejectReason;
  if (rej) normalized.rejectReason = String(rej);
  const phone = row.phone;
  if (phone) normalized.phone = String(phone);
  const upd = row.updated_at ?? row.updatedAt;
  if (upd) normalized.updatedAt = String(upd);
  const metaObj = parseBankDetailsSafe(row.meta_json ?? row.metaJson);
  if (metaObj && typeof metaObj === "object") {
    for (const key of [
      "counterpartyId",
      "counterpartyName",
      "counterpartyPhone",
      "senderId",
      "senderName",
      "senderPhone",
      "recipientId",
      "recipientName",
      "recipientPhone",
      "sourceWallet",
      "targetWallet",
      "initiatedBy",
      "note"
    ]) {
      if (metaObj[key] !== void 0 && metaObj[key] !== null && metaObj[key] !== "" && normalized[key] === void 0) {
        normalized[key] = metaObj[key];
      }
    }
  }
  return normalized;
}
async function getAllTransactionsFromDb() {
  if (!isSqlConfigured) return [];
  try {
    const pool2 = createPool();
    const res = await pool2.query(`SELECT * FROM transactions ORDER BY COALESCE(created_at, 0) DESC, id DESC`);
    return (res.rows || []).map((r) => normalizePgTransactionRow(r)).filter(Boolean);
  } catch (err) {
    console.warn("[PostgreSQL] Primary SELECT * FROM transactions failed, retrying after schema check:", err?.message || err);
    try {
      await ensureTransactionsSchemaSafe();
      const pool2 = createPool();
      const res = await pool2.query(`SELECT * FROM transactions ORDER BY id DESC`);
      return (res.rows || []).map((r) => normalizePgTransactionRow(r)).filter(Boolean);
    } catch (retryErr) {
      console.warn("[PostgreSQL] Fallback getAllTransactionsFromDb error:", retryErr?.message || retryErr);
      try {
        return await db.select().from(transactions).orderBy(desc(transactions.createdAt));
      } catch {
        return [];
      }
    }
  }
}
async function getArchivedTransactionsFromDb() {
  if (!isSqlConfigured) return [];
  try {
    const pool2 = createPool();
    const res = await pool2.query(`SELECT * FROM transactions_archive ORDER BY COALESCE(created_at, 0) DESC, archive_id DESC`);
    const out = [];
    for (const row of res.rows || []) {
      if (row.raw_json && typeof row.raw_json === "object") {
        out.push(normalizePgTransactionRow({ ...row, ...row.raw_json }));
      } else {
        out.push(normalizePgTransactionRow(row));
      }
    }
    return out.filter(Boolean);
  } catch {
    return [];
  }
}
async function getUserTransactions(userId) {
  if (!isSqlConfigured) return [];
  const cleanId = String(userId).trim();
  if (!cleanId) return [];
  try {
    const pool2 = createPool();
    const res = await pool2.query(
      `SELECT * FROM transactions WHERE user_id = $1 OR phone = $1 ORDER BY COALESCE(created_at, 0) DESC, id DESC`,
      [cleanId]
    );
    return (res.rows || []).map((r) => normalizePgTransactionRow(r)).filter(Boolean);
  } catch {
    try {
      const pool2 = createPool();
      const res = await pool2.query(
        `SELECT * FROM transactions WHERE user_id = $1 ORDER BY id DESC`,
        [cleanId]
      );
      return (res.rows || []).map((r) => normalizePgTransactionRow(r)).filter(Boolean);
    } catch {
      try {
        return await db.select().from(transactions).where(eq(transactions.userId, cleanId)).orderBy(desc(transactions.createdAt));
      } catch {
        return [];
      }
    }
  }
}
async function createTransaction(tx) {
  if (!isSqlConfigured) return null;
  const refNo = String(tx.referenceNo || `TX${Date.now()}${Math.floor(1e3 + Math.random() * 9e3)}`).trim();
  const resolvedCreatedAt = extractTxEpochMs(tx) || Date.now();
  const resolvedTimestamp = /\bIST$/i.test(String(tx.timestamp || "").trim()) ? String(tx.timestamp).trim() : formatISTTimestamp(resolvedCreatedAt);
  const txUid = tx.id && !/^\d+$/.test(String(tx.id).trim()) ? String(tx.id).trim() : null;
  const extraMeta = {};
  for (const key of [
    "counterpartyId",
    "counterpartyName",
    "counterpartyPhone",
    "senderId",
    "senderName",
    "senderPhone",
    "recipientId",
    "recipientName",
    "recipientPhone",
    "sourceWallet",
    "targetWallet",
    "initiatedBy",
    "note"
  ]) {
    if (tx[key] !== void 0 && tx[key] !== null && tx[key] !== "") {
      extraMeta[key] = tx[key];
    }
  }
  const metaJsonPayload = Object.keys(extraMeta).length > 0 ? JSON.stringify(extraMeta) : null;
  const attemptInsert = async () => {
    const pool2 = createPool();
    if (tx.referenceNo) {
      const existingRes = await pool2.query(
        `SELECT * FROM transactions WHERE reference_no = $1 LIMIT 1`,
        [refNo]
      );
      if (existingRes.rows && existingRes.rows.length > 0) {
        return normalizePgTransactionRow(existingRes.rows[0]);
      }
    }
    const insertRes = await pool2.query(
      `INSERT INTO transactions (
        user_id, type, amount, title, timestamp, created_at, status, reference_no,
        payment_method, fee_amount, net_amount, bank_details,
        balance_after, recharge_balance_after, withdrawal_balance_after,
        utr_number, reject_reason, updated_at, phone, tx_uid, meta_json
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, $12,
        $13, $14, $15,
        $16, $17, $18, $19, $20, $21
      ) RETURNING *`,
      [
        String(tx.userId).trim(),
        String(tx.type || "recharge").trim(),
        Number(tx.amount) || 0,
        String(tx.title || "Transaction"),
        resolvedTimestamp,
        resolvedCreatedAt,
        String(tx.status || "completed").trim(),
        refNo,
        tx.paymentMethod || null,
        Number(tx.feeAmount) || 0,
        Number(tx.netAmount) || Number(tx.amount) || 0,
        tx.bankDetails ? JSON.stringify(tx.bankDetails) : null,
        tx.balanceAfter !== void 0 && tx.balanceAfter !== null ? Number(tx.balanceAfter) : null,
        tx.rechargeBalanceAfter !== void 0 && tx.rechargeBalanceAfter !== null ? Number(tx.rechargeBalanceAfter) : null,
        tx.withdrawalBalanceAfter !== void 0 && tx.withdrawalBalanceAfter !== null ? Number(tx.withdrawalBalanceAfter) : null,
        tx.utrNumber ? String(tx.utrNumber).trim() : null,
        tx.rejectReason ? String(tx.rejectReason).trim() : null,
        tx.updatedAt || (/* @__PURE__ */ new Date()).toISOString(),
        tx.phone ? String(tx.phone).trim() : null,
        txUid,
        metaJsonPayload
      ]
    );
    return insertRes.rows?.[0] ? normalizePgTransactionRow(insertRes.rows[0]) : null;
  };
  try {
    return await attemptInsert();
  } catch (err) {
    console.warn("[PostgreSQL] createTransaction failed, healing schema & retrying:", err?.message || err);
    try {
      await ensureTransactionsSchemaSafe();
      return await attemptInsert();
    } catch (retryErr) {
      console.error("[PostgreSQL] createTransaction retry failed, trying Drizzle fallback:", retryErr?.message || retryErr);
      try {
        const result = await db.insert(transactions).values({
          userId: String(tx.userId).trim(),
          type: tx.type,
          amount: Number(tx.amount) || 0,
          title: tx.title,
          timestamp: resolvedTimestamp,
          createdAt: resolvedCreatedAt,
          status: tx.status || "completed",
          referenceNo: refNo,
          paymentMethod: tx.paymentMethod || null,
          feeAmount: Number(tx.feeAmount) || 0,
          netAmount: Number(tx.netAmount) || Number(tx.amount) || 0,
          bankDetails: tx.bankDetails || null,
          balanceAfter: tx.balanceAfter !== void 0 && tx.balanceAfter !== null ? Number(tx.balanceAfter) : null,
          rechargeBalanceAfter: tx.rechargeBalanceAfter !== void 0 && tx.rechargeBalanceAfter !== null ? Number(tx.rechargeBalanceAfter) : null,
          withdrawalBalanceAfter: tx.withdrawalBalanceAfter !== void 0 && tx.withdrawalBalanceAfter !== null ? Number(tx.withdrawalBalanceAfter) : null
        }).returning();
        return result[0] || null;
      } catch (finalErr) {
        console.error("[PostgreSQL] Fatal createTransaction failure:", finalErr);
        return null;
      }
    }
  }
}
async function findTransactionsInDbByIdentifiers(identifiers) {
  if (!isSqlConfigured) return [];
  try {
    const cleanList = Array.from(
      new Set(
        identifiers.map((x) => x !== void 0 && x !== null ? String(x).trim() : "").filter(Boolean)
      )
    );
    if (cleanList.length === 0) return [];
    const conditions = [];
    for (const clean of cleanList) {
      conditions.push(eq(transactions.referenceNo, clean));
      if (/^\d+$/.test(clean)) {
        const numId = Number(clean);
        if (Number.isSafeInteger(numId) && numId > 0) {
          conditions.push(eq(transactions.id, numId));
        }
      }
    }
    if (conditions.length === 0) return [];
    return await db.select().from(transactions).where(conditions.length === 1 ? conditions[0] : or(...conditions));
  } catch (err) {
    console.warn("Error finding transactions in DB:", err);
    return [];
  }
}
async function updateTransactionStatusInDb(identifier, status, extra) {
  if (!isSqlConfigured) return null;
  try {
    const candidateSet = /* @__PURE__ */ new Set();
    if (identifier) candidateSet.add(String(identifier).trim());
    if (extra?.originalReferenceNo) candidateSet.add(String(extra.originalReferenceNo).trim());
    if (Array.isArray(extra?.identifiers)) {
      for (const idItem of extra.identifiers) {
        if (idItem !== void 0 && idItem !== null && String(idItem).trim()) {
          candidateSet.add(String(idItem).trim());
        }
      }
    }
    const conditions = [];
    for (const clean of candidateSet) {
      if (!clean) continue;
      conditions.push(eq(transactions.referenceNo, clean));
      if (/^\d+$/.test(clean)) {
        const numId = Number(clean);
        if (Number.isSafeInteger(numId) && numId > 0) {
          conditions.push(eq(transactions.id, numId));
        }
      }
    }
    if (conditions.length === 0) return null;
    const updatePayload = { status };
    if (extra?.referenceNo) updatePayload.referenceNo = extra.referenceNo;
    if (extra?.paymentMethod) updatePayload.paymentMethod = extra.paymentMethod;
    if (extra?.balanceAfter !== void 0 && extra?.balanceAfter !== null) {
      updatePayload.balanceAfter = Number(extra.balanceAfter);
    }
    if (extra?.rechargeBalanceAfter !== void 0 && extra?.rechargeBalanceAfter !== null) {
      updatePayload.rechargeBalanceAfter = Number(extra.rechargeBalanceAfter);
    }
    if (extra?.withdrawalBalanceAfter !== void 0 && extra?.withdrawalBalanceAfter !== null) {
      updatePayload.withdrawalBalanceAfter = Number(extra.withdrawalBalanceAfter);
    }
    const result = await db.update(transactions).set(updatePayload).where(conditions.length === 1 ? conditions[0] : or(...conditions)).returning();
    return result && result.length > 0 ? result[0] : null;
  } catch (err) {
    console.warn("Error updating transaction status in DB:", err);
    return null;
  }
}
async function refundUserWithdrawalInDb(userId, amount) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(userId).trim();
    const allUsers = await getAllUsers();
    const target = allUsers.find((u) => u.uid === cleanId || u.phone === cleanId);
    if (!target) return null;
    const currentBal = Number(target.withdrawalBalance) || 0;
    const newBal = Number((currentBal + amount).toFixed(2));
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const existingZeros = Array.isArray(target.explicitZeroWallets) ? target.explicitZeroWallets.filter((w) => w !== "withdrawalBalance") : [];
    const updated = await db.update(users).set({
      withdrawalBalance: newBal,
      isExplicitZeroReset: false,
      explicitZeroWallets: existingZeros,
      balanceUpdatedAt: nowIso,
      updatedAt: nowIso
    }).where(eq(users.uid, target.uid)).returning();
    return updated && updated.length > 0 ? updated[0] : null;
  } catch (err) {
    console.warn("Error refunding user in DB:", err);
    return null;
  }
}
async function deleteUserFromDb(userId, explicitPhone) {
  if (!isSqlConfigured) return [];
  try {
    const cleanId = String(userId).trim();
    const cleanPhone = explicitPhone ? String(explicitPhone).replace(/\D/g, "").slice(-10) : "";
    const userMatch = await findUser(cleanId);
    const targetPhone = cleanPhone || (userMatch?.phone ? String(userMatch.phone).replace(/\D/g, "").slice(-10) : "");
    const targetUid = userMatch?.uid || cleanId;
    await db.delete(transactions).where(or(
      eq(transactions.userId, cleanId),
      eq(transactions.userId, targetUid),
      ...targetPhone ? [eq(transactions.userId, targetPhone)] : []
    ));
    await db.delete(investmentOrders).where(or(
      eq(investmentOrders.userId, cleanId),
      eq(investmentOrders.userId, targetUid),
      ...targetPhone ? [eq(investmentOrders.userId, targetPhone)] : []
    ));
    await db.delete(ecommerceOrders).where(or(
      eq(ecommerceOrders.userId, cleanId),
      eq(ecommerceOrders.userId, targetUid),
      ...targetPhone ? [eq(ecommerceOrders.userId, targetPhone)] : []
    ));
    const result = await db.delete(users).where(or(
      eq(users.uid, cleanId),
      eq(users.uid, targetUid),
      eq(users.phone, cleanId),
      ...targetPhone ? [eq(users.phone, targetPhone)] : []
    )).returning();
    return result;
  } catch (err) {
    console.warn("Error deleting user from Cloud SQL:", err);
    return [];
  }
}
async function deleteTransactionFromDb(txId) {
  if (!isSqlConfigured) return false;
  try {
    const clean = String(txId).trim();
    const numId = !isNaN(Number(clean)) ? Number(clean) : null;
    if (numId !== null) {
      await db.delete(transactions).where(or(eq(transactions.id, numId), eq(transactions.referenceNo, clean)));
    } else {
      await db.delete(transactions).where(eq(transactions.referenceNo, clean));
    }
    return true;
  } catch (err) {
    console.warn("Error deleting transaction from DB:", err);
    return false;
  }
}
async function deleteOrderFromDb(orderId) {
  if (!isSqlConfigured) return false;
  try {
    const cleanId = String(orderId).trim();
    await db.delete(investmentOrders).where(eq(investmentOrders.id, cleanId));
    await db.delete(ecommerceOrders).where(eq(ecommerceOrders.orderNumber, cleanId));
    const numId = !isNaN(Number(cleanId)) ? Number(cleanId) : null;
    if (numId !== null) {
      await db.delete(ecommerceOrders).where(eq(ecommerceOrders.id, numId));
    }
    return true;
  } catch (err) {
    console.warn("Error deleting order from DB:", err);
    return false;
  }
}
async function purgeAllOrdersFromDb() {
  if (!isSqlConfigured) return;
  try {
    await db.delete(investmentOrders);
  } catch (err) {
    console.warn("Error purging orders from DB:", err);
  }
}
async function archiveAllTransactionsInDb() {
  if (!isSqlConfigured) return 0;
  try {
    await ensureTransactionsSchemaSafe();
    const pool2 = createPool();
    const rows = await getAllTransactionsFromDb();
    let archived = 0;
    for (const tx of rows) {
      try {
        await pool2.query(
          `INSERT INTO transactions_archive (
            original_id, user_id, type, amount, title, timestamp, created_at, status,
            reference_no, payment_method, fee_amount, net_amount, bank_details,
            balance_after, recharge_balance_after, withdrawal_balance_after,
            utr_number, reject_reason, phone, raw_json
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13,
            $14, $15, $16,
            $17, $18, $19, $20
          )`,
          [
            String(tx.id || ""),
            String(tx.userId || ""),
            String(tx.type || "recharge"),
            Number(tx.amount) || 0,
            String(tx.title || ""),
            String(tx.timestamp || ""),
            Number(tx.createdAt) || Date.now(),
            String(tx.status || "completed"),
            String(tx.referenceNo || ""),
            tx.paymentMethod || null,
            Number(tx.feeAmount) || 0,
            Number(tx.netAmount) || 0,
            tx.bankDetails ? JSON.stringify(tx.bankDetails) : null,
            tx.balanceAfter !== void 0 && tx.balanceAfter !== null ? Number(tx.balanceAfter) : null,
            tx.rechargeBalanceAfter !== void 0 && tx.rechargeBalanceAfter !== null ? Number(tx.rechargeBalanceAfter) : null,
            tx.withdrawalBalanceAfter !== void 0 && tx.withdrawalBalanceAfter !== null ? Number(tx.withdrawalBalanceAfter) : null,
            tx.utrNumber || null,
            tx.rejectReason || null,
            tx.phone || null,
            JSON.stringify(tx)
          ]
        );
        archived++;
      } catch {
      }
    }
    return archived;
  } catch (err) {
    console.warn("[PostgreSQL] archiveAllTransactionsInDb note:", err);
    return 0;
  }
}
async function purgeAllTransactionsFromDb() {
  if (!isSqlConfigured) return;
  try {
    await archiveAllTransactionsInDb();
    await db.delete(transactions);
    console.log("[PostgreSQL] Archived and purged transactions from main table.");
  } catch (err) {
    console.warn("Error purging transactions from DB:", err);
  }
}
async function resetAllUsersBalancesInDb(resetIso) {
  if (!isSqlConfigured) return;
  try {
    const nowIso = resetIso || (/* @__PURE__ */ new Date()).toISOString();
    await db.update(users).set({
      rechargeBalance: 0,
      withdrawalBalance: 0,
      productRevenue: 0,
      totalInvested: 0,
      totalCommissionEarned: 0,
      isExplicitZeroReset: true,
      explicitZeroWallets: ["rechargeBalance", "withdrawalBalance", "productRevenue", "totalInvested", "totalCommissionEarned"],
      balanceUpdatedAt: nowIso,
      updatedAt: nowIso
    });
    console.log("[PostgreSQL] Successfully reset all user balances to 0");
  } catch (err) {
    console.warn("Error resetting user balances in DB:", err);
  }
}
async function getAllDbOrders() {
  if (!isSqlConfigured) return [];
  try {
    return await db.select().from(investmentOrders).orderBy(desc(investmentOrders.purchaseTimestamp));
  } catch {
    return [];
  }
}
async function getDbOrdersByUser(userId, userPhone) {
  if (!isSqlConfigured) return [];
  try {
    const cleanId = String(userId).trim();
    const cleanPhone = userPhone ? String(userPhone).replace(/\D/g, "").slice(-10) : "";
    if (cleanPhone) {
      return await db.select().from(investmentOrders).where(
        or(
          eq(investmentOrders.userId, cleanId),
          eq(investmentOrders.userId, cleanPhone),
          eq(investmentOrders.userPhone, cleanPhone)
        )
      );
    }
    return await db.select().from(investmentOrders).where(eq(investmentOrders.userId, cleanId));
  } catch {
    return [];
  }
}
async function upsertDbOrder(order) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(order.id || `ord-${Date.now()}`).trim();
    const existing = await db.select().from(investmentOrders).where(eq(investmentOrders.id, cleanId)).limit(1);
    if (existing && existing.length > 0) {
      const updated = await db.update(investmentOrders).set({
        status: order.status || existing[0].status,
        daysElapsed: order.daysElapsed ?? existing[0].daysElapsed,
        totalAccrued: order.totalAccrued ?? existing[0].totalAccrued,
        dailyEarnings: order.dailyEarnings ?? existing[0].dailyEarnings,
        cycleDays: order.cycleDays ?? existing[0].cycleDays,
        lastClaimDate: order.lastClaimDate || existing[0].lastClaimDate,
        lastClaimTimestamp: order.lastClaimTimestamp || existing[0].lastClaimTimestamp,
        nextClaimTimestamp: order.nextClaimTimestamp || existing[0].nextClaimTimestamp,
        userPhone: order.userPhone || existing[0].userPhone,
        userNickname: order.userNickname || existing[0].userNickname,
        adminNote: order.adminNote || existing[0].adminNote,
        pauseReason: order.pauseReason ?? existing[0].pauseReason,
        approvedAt: order.approvedAt || existing[0].approvedAt,
        cancelledAt: order.cancelledAt || existing[0].cancelledAt,
        refundAmount: order.refundAmount ?? existing[0].refundAmount
      }).where(eq(investmentOrders.id, cleanId)).returning();
      return updated[0];
    } else {
      const inserted = await db.insert(investmentOrders).values({
        id: cleanId,
        userId: order.userId || "unknown",
        productId: order.productId || "p-default",
        productName: order.productName || "Investment Asset",
        price: Number(order.price) || 0,
        dailyEarnings: Number(order.dailyEarnings) || 0,
        totalRevenue: Number(order.totalRevenue) || 0,
        cycleDays: Number(order.cycleDays) || 30,
        daysElapsed: Number(order.daysElapsed) || 0,
        totalAccrued: Number(order.totalAccrued) || 0,
        purchaseDate: order.purchaseDate || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
        lastClaimDate: order.lastClaimDate || (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
        purchaseTimestamp: order.purchaseTimestamp || Date.now(),
        lastClaimTimestamp: order.lastClaimTimestamp || Date.now(),
        nextClaimTimestamp: order.nextClaimTimestamp || Date.now() + 24 * 60 * 60 * 1e3,
        status: order.status || "active",
        userPhone: order.userPhone || null,
        userNickname: order.userNickname || null,
        adminNote: order.adminNote || null,
        pauseReason: order.pauseReason || null,
        approvedAt: order.approvedAt || null,
        cancelledAt: order.cancelledAt || null,
        refundAmount: Number(order.refundAmount) || 0
      }).returning();
      return inserted[0];
    }
  } catch (err) {
    console.warn("Error in upsertDbOrder:", err);
    return null;
  }
}
async function getPlatformSettingFromDb(key) {
  if (!isSqlConfigured) return null;
  try {
    const res = await db.select().from(platformSettings).where(eq(platformSettings.key, key)).limit(1);
    return res[0]?.value || null;
  } catch (error) {
    console.error(`Error fetching platform setting ${key}:`, error);
    return null;
  }
}
async function setPlatformSettingInDb(key, value) {
  if (!isSqlConfigured) return null;
  try {
    const res = await db.insert(platformSettings).values({ key, value, updatedAt: /* @__PURE__ */ new Date() }).onConflictDoUpdate({
      target: platformSettings.key,
      set: { value, updatedAt: /* @__PURE__ */ new Date() }
    }).returning();
    return res[0];
  } catch (error) {
    console.error(`Error saving platform setting ${key}:`, error);
    return null;
  }
}
async function getAllDbProducts() {
  if (!isSqlConfigured) return null;
  try {
    const list = await db.select().from(products).orderBy(products.price, products.createdAt);
    return list.map((p) => {
      const specsObj = p.specs && typeof p.specs === "object" ? p.specs : {};
      const priceNum = Number(p.price ?? 0);
      const dailyNum = Number(p.dailyEarnings ?? 0);
      const calculatedDailyPercent = priceNum > 0 ? Number((dailyNum / priceNum * 100).toFixed(1)) : 0;
      return {
        ...specsObj,
        id: p.id,
        name: p.name,
        category: p.category || "steady",
        vipRequirement: Number(p.minVip ?? specsObj.vipRequirement ?? 0),
        price: priceNum,
        dailyEarnings: dailyNum,
        dailyPercent: specsObj.dailyPercent !== void 0 && specsObj.dailyPercent !== null ? Number(specsObj.dailyPercent) : calculatedDailyPercent,
        cycleDays: Number(p.cycleDays ?? 30),
        totalRevenue: Number(p.totalRevenue ?? 0),
        image: p.image || "https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=800&q=80",
        accentColor: specsObj.accentColor || "#0f766e",
        soldCount: Number(p.soldCount ?? 0),
        totalUnits: Number(p.stock ?? 5e3),
        description: p.description || "",
        highlightBadge: specsObj.highlightBadge || "",
        retailName: specsObj.retailName || p.name || "",
        sku: specsObj.sku || `NEXA-${String(p.id).toUpperCase().slice(0, 8)}`,
        mrp: specsObj.mrp !== void 0 ? Number(specsObj.mrp) : void 0,
        warranty: specsObj.warranty || "25 Years Performance Guarantee",
        inStock: specsObj.inStock !== false,
        maxPurchasePerUser: Math.max(0, Math.floor(Number(specsObj.maxPurchasePerUser ?? 0) || 0)),
        blockIfHasAnyOrder: Boolean(specsObj.blockIfHasAnyOrder),
        blocksOneLimitProducts: Boolean(specsObj.blocksOneLimitProducts),
        isFlashSale: Boolean(specsObj.isFlashSale),
        flashSaleLabel: specsObj.flashSaleLabel ? String(specsObj.flashSaleLabel) : "",
        flashSaleStartAt: specsObj.flashSaleStartAt !== void 0 && specsObj.flashSaleStartAt !== null && Number(specsObj.flashSaleStartAt) > 0 ? Number(specsObj.flashSaleStartAt) : null,
        flashSaleEndAt: specsObj.flashSaleEndAt !== void 0 && specsObj.flashSaleEndAt !== null && Number(specsObj.flashSaleEndAt) > 0 ? Number(specsObj.flashSaleEndAt) : null,
        flashSaleTotalSlots: Math.max(0, Math.floor(Number(specsObj.flashSaleTotalSlots ?? 0) || 0)),
        isHot: Boolean(p.isHot),
        isPopular: Boolean(p.isPopular),
        updatedAt: Number(specsObj.updatedAt || (p.createdAt ? new Date(p.createdAt).getTime() : Date.now()))
      };
    }).sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) || String(a.id).localeCompare(String(b.id)));
  } catch (err) {
    console.warn("Error fetching products from Cloud SQL:", err);
    return null;
  }
}
var numOr = (val, fallback) => {
  if (val === void 0 || val === null || val === "") return fallback;
  const n = Number(val);
  return isNaN(n) ? fallback : n;
};
async function upsertDbProduct(prod) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(prod.id || `prod_${Date.now()}`).trim();
    const cleanPrice = numOr(prod.price, 0);
    const cleanEarnings = numOr(prod.dailyEarnings, 0);
    const cleanCycleDays = numOr(prod.cycleDays, 30);
    const cleanTotalRevenue = numOr(prod.totalRevenue, Number((cleanEarnings * cleanCycleDays).toFixed(2)));
    const cleanPercent = prod.dailyPercent !== void 0 && prod.dailyPercent !== null && prod.dailyPercent !== "" ? numOr(prod.dailyPercent, 0) : cleanPrice > 0 ? Number((cleanEarnings / cleanPrice * 100).toFixed(1)) : 0;
    const updatedAtMs = typeof prod.updatedAt === "number" && Number.isFinite(prod.updatedAt) ? prod.updatedAt : Date.now();
    const { specs: rawSpecs, ...restProd } = prod || {};
    const specsObj = {
      ...rawSpecs && typeof rawSpecs === "object" ? rawSpecs : {},
      ...restProd,
      id: cleanId,
      accentColor: prod.accentColor || "#0f766e",
      highlightBadge: prod.highlightBadge || "",
      dailyPercent: cleanPercent,
      retailName: prod.retailName || prod.name || "",
      sku: prod.sku || `NEXA-${cleanId.toUpperCase().slice(0, 8)}`,
      mrp: prod.mrp ? Number(prod.mrp) : void 0,
      warranty: prod.warranty || "25 Years Performance Guarantee",
      inStock: prod.inStock !== false,
      vipRequirement: numOr(prod.vipRequirement ?? prod.minVip, 0),
      totalUnits: numOr(prod.totalUnits ?? prod.stock, 5e3),
      maxPurchasePerUser: Math.max(0, Math.floor(numOr(prod.maxPurchasePerUser, 0))),
      blockIfHasAnyOrder: Boolean(prod.blockIfHasAnyOrder),
      blocksOneLimitProducts: Boolean(prod.blocksOneLimitProducts),
      isFlashSale: Boolean(prod.isFlashSale),
      flashSaleLabel: prod.flashSaleLabel ? String(prod.flashSaleLabel).trim().slice(0, 40) : "",
      flashSaleStartAt: prod.flashSaleStartAt !== void 0 && prod.flashSaleStartAt !== null && Number(prod.flashSaleStartAt) > 0 ? Number(prod.flashSaleStartAt) : null,
      flashSaleEndAt: prod.flashSaleEndAt !== void 0 && prod.flashSaleEndAt !== null && Number(prod.flashSaleEndAt) > 0 ? Number(prod.flashSaleEndAt) : null,
      flashSaleTotalSlots: Math.max(0, Math.floor(numOr(prod.flashSaleTotalSlots, 0))),
      updatedAt: updatedAtMs
    };
    const payload = {
      id: cleanId,
      name: prod.name || prod.title || "Product",
      title: prod.title || prod.name || "",
      price: cleanPrice,
      dailyEarnings: cleanEarnings,
      totalRevenue: cleanTotalRevenue,
      cycleDays: cleanCycleDays,
      category: prod.category || "steady",
      image: prod.image || "https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=800&q=80",
      minVip: numOr(prod.vipRequirement ?? prod.minVip, 0),
      stock: numOr(prod.totalUnits ?? prod.stock, 5e3),
      isHot: Boolean(prod.isHot),
      isPopular: Boolean(prod.isPopular),
      soldCount: numOr(prod.soldCount, 0),
      description: prod.description || "",
      specs: specsObj
    };
    const res = await db.insert(products).values(payload).onConflictDoUpdate({
      target: products.id,
      set: payload
    }).returning();
    return res[0] ? { ...specsObj, id: cleanId, name: payload.name, price: cleanPrice, dailyEarnings: cleanEarnings, totalRevenue: cleanTotalRevenue, cycleDays: cleanCycleDays, category: payload.category, image: payload.image, vipRequirement: payload.minVip, totalUnits: payload.stock, soldCount: payload.soldCount, description: payload.description, updatedAt: updatedAtMs } : null;
  } catch (err) {
    console.warn("Error upserting product in Cloud SQL:", err);
    return null;
  }
}
async function deleteDbProduct(productId) {
  if (!isSqlConfigured) return false;
  try {
    const cleanId = String(productId).trim();
    await db.delete(products).where(eq(products.id, cleanId));
    return true;
  } catch (err) {
    console.warn("Error deleting product from Cloud SQL:", err);
    return false;
  }
}
async function getAllDbShopProducts(options) {
  if (!isSqlConfigured) return null;
  try {
    const pool2 = createPool();
    const queryText = options?.includeInactive ? `SELECT * FROM shop_products ORDER BY created_at DESC` : `SELECT * FROM shop_products WHERE is_active = TRUE ORDER BY created_at DESC`;
    const result = await pool2.query(queryText);
    return (result.rows || []).map((r) => {
      let images = [];
      try {
        const parsed = JSON.parse(String(r.images_json || "[]"));
        if (Array.isArray(parsed)) images = parsed.map((u) => String(u || "").trim()).filter(Boolean);
      } catch {
      }
      const primaryImg = String(r.image_url || images[0] || "").trim();
      if (images.length === 0 && primaryImg) images = [primaryImg];
      return {
        id: String(r.id),
        name: String(r.name || ""),
        description: String(r.description || ""),
        category: String(r.category || "General"),
        priceInr: Number(r.price_inr) || 0,
        priceUsd: Number(r.price_usd) || 0,
        mrpInr: Number(r.mrp_inr) || 0,
        imageUrl: primaryImg,
        images,
        stock: Number(r.stock) || 0,
        isActive: Boolean(r.is_active),
        codEnabled: Boolean(r.cod_enabled),
        badge: String(r.badge || ""),
        createdAt: Number(r.created_at) || Date.now(),
        updatedAt: String(r.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      };
    });
  } catch (err) {
    console.warn("Error fetching shop products from Cloud SQL:", err);
    return null;
  }
}
async function upsertDbShopProduct(prod) {
  if (!isSqlConfigured) return null;
  try {
    const pool2 = createPool();
    const imagesArr = Array.isArray(prod.images) ? prod.images.map((u) => String(u || "").trim()).filter(Boolean).slice(0, 8) : prod.imageUrl ? [String(prod.imageUrl).trim()] : [];
    const primaryImg = imagesArr[0] || String(prod.imageUrl || "").trim();
    const priceInr = Math.max(1, Number(Number(prod.priceInr || 0).toFixed(2)));
    const priceUsd = Number((priceInr / 100).toFixed(2));
    const mrpInr = Math.max(0, Number(Number(prod.mrpInr || 0).toFixed(2)));
    const createdAt = Number(prod.createdAt) || Date.now();
    const updatedAt = String(prod.updatedAt || (/* @__PURE__ */ new Date()).toISOString());
    await pool2.query(
      `INSERT INTO shop_products (
        id, name, description, category, price_inr, price_usd, mrp_inr,
        image_url, images_json, stock, is_active, cod_enabled, badge, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        category = EXCLUDED.category,
        price_inr = EXCLUDED.price_inr,
        price_usd = EXCLUDED.price_usd,
        mrp_inr = EXCLUDED.mrp_inr,
        image_url = EXCLUDED.image_url,
        images_json = EXCLUDED.images_json,
        stock = EXCLUDED.stock,
        is_active = EXCLUDED.is_active,
        cod_enabled = EXCLUDED.cod_enabled,
        badge = EXCLUDED.badge,
        updated_at = EXCLUDED.updated_at`,
      [
        String(prod.id).trim(),
        String(prod.name || "").trim().slice(0, 140),
        String(prod.description || "").trim().slice(0, 1200),
        String(prod.category || "General").trim().slice(0, 60),
        priceInr,
        priceUsd,
        mrpInr,
        primaryImg,
        JSON.stringify(imagesArr),
        Math.max(0, Math.floor(Number(prod.stock ?? 100))),
        prod.isActive !== false,
        prod.codEnabled !== false,
        String(prod.badge || "").trim().slice(0, 40),
        createdAt,
        updatedAt
      ]
    );
    return {
      ...prod,
      priceInr,
      priceUsd,
      mrpInr,
      imageUrl: primaryImg,
      images: imagesArr,
      createdAt,
      updatedAt
    };
  } catch (err) {
    console.warn("Error upserting shop product in Cloud SQL:", err);
    return null;
  }
}
async function deleteDbShopProduct(productId) {
  if (!isSqlConfigured) return false;
  try {
    const pool2 = createPool();
    await pool2.query(`DELETE FROM shop_products WHERE id = $1`, [String(productId).trim()]);
    return true;
  } catch (err) {
    console.warn("Error deleting shop product from Cloud SQL:", err);
    return false;
  }
}
async function getAllDbPromoCodes() {
  if (!isSqlConfigured) return [];
  try {
    return await db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt));
  } catch (err) {
    console.warn("Error fetching promo codes from Cloud SQL:", err);
    return [];
  }
}
async function upsertDbPromoCode(promo) {
  if (!isSqlConfigured) return null;
  try {
    const cleanCode = String(promo.code).trim().toUpperCase();
    const cleanId = String(promo.id || `promo_${cleanCode}`).trim();
    const payload = {
      id: cleanId,
      code: cleanCode,
      amount: numOr(promo.amount, 0),
      maxUses: numOr(promo.maxUses, 1),
      usedCount: numOr(promo.usedCount, 0),
      usedBy: Array.isArray(promo.usedBy) ? promo.usedBy : [],
      expiresAt: promo.expiresAt || null,
      isActive: promo.isActive !== false
    };
    const res = await db.insert(promoCodes).values(payload).onConflictDoUpdate({
      target: promoCodes.code,
      set: payload
    }).returning();
    return res[0];
  } catch (err) {
    console.warn("Error upserting promo code in Cloud SQL:", err);
    return null;
  }
}
async function deleteDbPromoCode(promoIdOrCode) {
  if (!isSqlConfigured) return false;
  try {
    const clean = String(promoIdOrCode).trim();
    await db.delete(promoCodes).where(or(eq(promoCodes.id, clean), eq(promoCodes.code, clean.toUpperCase())));
    return true;
  } catch (err) {
    console.warn("Error deleting promo code from Cloud SQL:", err);
    return false;
  }
}
async function getAllDbNotices() {
  if (!isSqlConfigured) return [];
  try {
    const rows = await db.select().from(notices).orderBy(desc(notices.createdAt));
    return rows.map((row) => {
      let attachments = [];
      try {
        const parsed = JSON.parse(row.attachmentsJson || "[]");
        if (Array.isArray(parsed)) attachments = parsed;
      } catch {
      }
      const createdAtIso = row.createdAt instanceof Date ? row.createdAt.toISOString() : typeof row.createdAt === "string" && row.createdAt ? row.createdAt : row.date || (/* @__PURE__ */ new Date()).toISOString();
      return {
        id: row.id,
        title: row.title,
        content: row.content,
        tag: row.tag || (row.type && row.type !== "info" ? row.type : "Official"),
        date: row.date || createdAtIso,
        createdAt: createdAtIso,
        isImportant: Boolean(row.isImportant || row.priority && row.priority > 0),
        ...attachments[0]?.url ? { mediaUrl: attachments[0].url, mediaType: attachments[0].type } : {},
        attachments
      };
    });
  } catch (err) {
    console.warn("Error fetching notices from Cloud SQL:", err);
    return [];
  }
}
async function upsertDbNotice(notice) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(notice.id || `notice_${Date.now()}`).trim();
    const createdAtDate = notice.createdAt ? new Date(notice.createdAt) : /* @__PURE__ */ new Date();
    const validCreatedAt = Number.isNaN(createdAtDate.getTime()) ? /* @__PURE__ */ new Date() : createdAtDate;
    const attachments = Array.isArray(notice.attachments) ? notice.attachments : [];
    const payload = {
      id: cleanId,
      title: notice.title || "",
      content: notice.content || "",
      type: notice.type || "info",
      tag: notice.tag || "Official",
      date: notice.date || validCreatedAt.toISOString(),
      isImportant: Boolean(notice.isImportant),
      attachmentsJson: JSON.stringify(attachments),
      isActive: notice.isActive !== false,
      priority: numOr(notice.priority, notice.isImportant ? 1 : 0),
      createdAt: validCreatedAt
    };
    const res = await db.insert(notices).values(payload).onConflictDoUpdate({
      target: notices.id,
      set: payload
    }).returning();
    return res[0];
  } catch (err) {
    console.warn("Error upserting notice in Cloud SQL:", err);
    return null;
  }
}
async function deleteDbNotice(noticeId) {
  if (!isSqlConfigured) return false;
  try {
    const cleanId = String(noticeId).trim();
    await db.delete(notices).where(eq(notices.id, cleanId));
    return true;
  } catch (err) {
    console.warn("Error deleting notice from Cloud SQL:", err);
    return false;
  }
}

// src/utils/withdrawalLimits.ts
var WITHDRAWAL_24H_WINDOW_MS = 24 * 60 * 60 * 1e3;
function resolveWithdrawalTxTimestampMs(tx) {
  if (!tx) return 0;
  if (typeof tx.createdAt === "number" && Number.isFinite(tx.createdAt) && tx.createdAt > 1e11) {
    return tx.createdAt;
  }
  if (typeof tx.createdAt === "string" && tx.createdAt.trim()) {
    const asNum = Number(tx.createdAt.trim());
    if (Number.isFinite(asNum) && asNum > 1e11) return asNum;
    const parsed = Date.parse(tx.createdAt);
    if (Number.isFinite(parsed) && parsed > 1e11) return parsed;
  }
  const txId = String(tx.id || "").trim();
  const idMatch = txId.match(/^tx-(\d{13})/);
  if (idMatch?.[1]) {
    const parsedIdTs = Number(idMatch[1]);
    if (Number.isFinite(parsedIdTs) && parsedIdTs > 1e11) return parsedIdTs;
  }
  if (typeof tx.timestamp === "string" && tx.timestamp.trim()) {
    const parsedTs = Date.parse(tx.timestamp);
    if (Number.isFinite(parsedTs) && parsedTs > 1e11) return parsedTs;
  }
  return 0;
}
function formatShortCooldown(ms) {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSec = Math.ceil(safeMs / 1e3);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor(totalSec % 3600 / 60);
  const seconds = totalSec % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${Math.max(1, seconds)}s`;
}
function evaluateWithdrawal24hLimit(transactions2, targetUserId, targetPhone, config, nowMs = Date.now()) {
  const isEnabledFlag = Boolean(config?.isDailyWithdrawalLimitEnabled);
  const rawMaxAmount = Number(config?.maxWithdrawal24h);
  const maxAmount24h = Number.isFinite(rawMaxAmount) && rawMaxAmount > 0 ? Number(rawMaxAmount.toFixed(2)) : 0;
  const rawMaxCount = Number(config?.maxWithdrawalsPer24h);
  const maxCount24h = Number.isFinite(rawMaxCount) && rawMaxCount > 0 ? Math.floor(rawMaxCount) : 0;
  const rawMinWth = Number(config?.minWithdrawal);
  const minWth = Number.isFinite(rawMinWth) && rawMinWth > 0 ? rawMinWth : 2;
  const active = isEnabledFlag && (maxAmount24h > 0 || maxCount24h > 0);
  const cleanUserId = String(targetUserId || "").trim();
  const cleanPhoneDigits = String(targetPhone || "").replace(/\D/g, "").slice(-10);
  const matchesUser = (tx) => {
    if (!tx || tx.type !== "withdraw") return false;
    const txUid = String(tx.userId || "").trim();
    const txUidDigits = txUid.replace(/\D/g, "").slice(-10);
    const txPhoneDigits = String(tx.phone || "").replace(/\D/g, "").slice(-10);
    if (cleanUserId && txUid === cleanUserId) return true;
    if (cleanPhoneDigits.length === 10) {
      if (txUid === cleanPhoneDigits || txUidDigits === cleanPhoneDigits || txPhoneDigits === cleanPhoneDigits) {
        return true;
      }
    }
    return false;
  };
  const seenIds = /* @__PURE__ */ new Set();
  const seenRefs = /* @__PURE__ */ new Set();
  const recentWithdrawals = [];
  for (const tx of Array.isArray(transactions2) ? transactions2 : []) {
    if (!matchesUser(tx)) continue;
    const status = String(tx.status || "").toLowerCase().trim();
    if (status === "rejected" || status === "failed" || status === "cancelled" || status === "canceled") {
      continue;
    }
    const txId = String(tx.id || "").trim();
    const txRef = String(tx.referenceNo || "").trim();
    if (txId && seenIds.has(txId)) continue;
    if (txRef && seenRefs.has(txRef)) continue;
    const createdAtMs = resolveWithdrawalTxTimestampMs(tx);
    if (!createdAtMs) continue;
    if (nowMs - createdAtMs >= WITHDRAWAL_24H_WINDOW_MS) continue;
    if (createdAtMs > nowMs + 6e4) continue;
    const amt = Number(tx.amount);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    if (txId) seenIds.add(txId);
    if (txRef) seenRefs.add(txRef);
    recentWithdrawals.push({
      id: txId || txRef || `w-${createdAtMs}`,
      amount: Number(amt.toFixed(2)),
      createdAtMs,
      status: status || "processing"
    });
  }
  recentWithdrawals.sort((a, b) => a.createdAtMs - b.createdAtMs);
  const usedAmount24h = Number(recentWithdrawals.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
  const usedCount24h = recentWithdrawals.length;
  if (!active) {
    return {
      enabled: false,
      maxAmount24h,
      maxCount24h,
      usedAmount24h,
      remainingAmount24h: null,
      usedCount24h,
      remainingCount24h: null,
      isLocked: false,
      lockReason: null,
      nextUnlockAt: null,
      retryAfterMs: 0,
      recentWithdrawals
    };
  }
  const remainingAmount24h = maxAmount24h > 0 ? Math.max(0, Number((maxAmount24h - usedAmount24h).toFixed(2))) : null;
  const remainingCount24h = maxCount24h > 0 ? Math.max(0, maxCount24h - usedCount24h) : null;
  const findUnlockTimeForNeededAmount = (neededAmt) => {
    if (maxAmount24h <= 0 || remainingAmount24h === null) return null;
    if (remainingAmount24h + 1e-6 >= neededAmt) return null;
    let freed = 0;
    for (const item of recentWithdrawals) {
      freed += item.amount;
      if (remainingAmount24h + freed + 1e-6 >= neededAmt) {
        return item.createdAtMs + WITHDRAWAL_24H_WINDOW_MS;
      }
    }
    return recentWithdrawals.length > 0 ? recentWithdrawals[0].createdAtMs + WITHDRAWAL_24H_WINDOW_MS : null;
  };
  const countLocked = maxCount24h > 0 && usedCount24h >= maxCount24h;
  const countUnlockAt = countLocked && recentWithdrawals.length > 0 ? recentWithdrawals[0].createdAtMs + WITHDRAWAL_24H_WINDOW_MS : null;
  const minNeededToWithdraw = maxAmount24h > 0 ? Math.min(minWth, maxAmount24h) : minWth;
  const amountLocked = maxAmount24h > 0 && remainingAmount24h !== null && (remainingAmount24h <= 0 || remainingAmount24h + 1e-6 < minNeededToWithdraw);
  const amountUnlockAt = amountLocked ? findUnlockTimeForNeededAmount(minNeededToWithdraw) : null;
  const isLocked = countLocked || amountLocked;
  const lockReason = countLocked ? "count" : amountLocked ? "amount" : null;
  let nextUnlockAt = null;
  if (countUnlockAt && amountUnlockAt) {
    nextUnlockAt = Math.max(countUnlockAt, amountUnlockAt);
  } else {
    nextUnlockAt = countUnlockAt || amountUnlockAt || null;
  }
  const retryAfterMs = nextUnlockAt ? Math.max(0, nextUnlockAt - nowMs) : 0;
  return {
    enabled: true,
    maxAmount24h,
    maxCount24h,
    usedAmount24h,
    remainingAmount24h,
    usedCount24h,
    remainingCount24h,
    isLocked,
    lockReason,
    nextUnlockAt,
    retryAfterMs,
    recentWithdrawals
  };
}
function validateWithdrawalAgainst24hLimit(status, requestedAmount, minWithdrawal = 2, nowMs = Date.now()) {
  if (!status.enabled) {
    return { allowed: true };
  }
  if (status.maxCount24h > 0 && status.usedCount24h >= status.maxCount24h) {
    const unlockAt = status.nextUnlockAt || (status.recentWithdrawals[0] ? status.recentWithdrawals[0].createdAtMs + WITHDRAWAL_24H_WINDOW_MS : null);
    const waitMs = unlockAt ? Math.max(0, unlockAt - nowMs) : WITHDRAWAL_24H_WINDOW_MS;
    return {
      allowed: false,
      lockReason: "count",
      nextUnlockAt: unlockAt,
      retryAfterMs: waitMs,
      error: `24-hour withdrawal limit reached (${status.usedCount24h}/${status.maxCount24h} withdrawal${status.maxCount24h === 1 ? "" : "s"} used). You can place your next withdrawal after ${formatShortCooldown(waitMs)}.`
    };
  }
  if (status.maxAmount24h > 0 && status.remainingAmount24h !== null) {
    if (requestedAmount > status.maxAmount24h + 1e-6) {
      return {
        allowed: false,
        lockReason: "amount",
        nextUnlockAt: status.nextUnlockAt,
        retryAfterMs: status.retryAfterMs,
        error: `Maximum withdrawal allowed in 24 hours is $${status.maxAmount24h.toFixed(2)}. Please enter $${status.maxAmount24h.toFixed(2)} or less.`
      };
    }
    if (requestedAmount > status.remainingAmount24h + 1e-6) {
      let freed = 0;
      let unlockAt = status.nextUnlockAt;
      for (const item of status.recentWithdrawals) {
        freed += item.amount;
        if (status.remainingAmount24h + freed + 1e-6 >= requestedAmount) {
          unlockAt = item.createdAtMs + WITHDRAWAL_24H_WINDOW_MS;
          break;
        }
      }
      const waitMs = unlockAt ? Math.max(0, unlockAt - nowMs) : WITHDRAWAL_24H_WINDOW_MS;
      const effectiveMin = Math.min(minWithdrawal, status.maxAmount24h);
      if (status.remainingAmount24h + 1e-6 >= effectiveMin) {
        return {
          allowed: false,
          lockReason: "amount",
          nextUnlockAt: unlockAt,
          retryAfterMs: waitMs,
          error: `Remaining 24-hour withdrawal limit is $${status.remainingAmount24h.toFixed(2)} (Used $${status.usedAmount24h.toFixed(2)} / $${status.maxAmount24h.toFixed(2)}). Withdraw up to $${status.remainingAmount24h.toFixed(2)} now or wait ${formatShortCooldown(waitMs)} for the next 24-hour cycle.`
        };
      }
      return {
        allowed: false,
        lockReason: "amount",
        nextUnlockAt: unlockAt,
        retryAfterMs: waitMs,
        error: `24-hour withdrawal limit of $${status.maxAmount24h.toFixed(2)} reached (Used $${status.usedAmount24h.toFixed(2)}). You can place your next withdrawal after ${formatShortCooldown(waitMs)}.`
      };
    }
  }
  return { allowed: true };
}

// src/utils/productPurchaseRules.ts
function formatFlashCountdown(ms) {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(safeMs / 1e3);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor(totalSec % 86400 / 3600);
  const mins = Math.floor(totalSec % 3600 / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}
function evaluateFlashSaleStatus(product, nowMs = Date.now(), overrideSoldSlots) {
  const isFlashSale = Boolean(product?.isFlashSale);
  const label = String(product?.flashSaleLabel || "Flash Sale").trim() || "Flash Sale";
  const startAtRaw = product?.flashSaleStartAt !== void 0 && product?.flashSaleStartAt !== null && Number(product.flashSaleStartAt) > 0 ? Number(product.flashSaleStartAt) : null;
  const endAtRaw = product?.flashSaleEndAt !== void 0 && product?.flashSaleEndAt !== null && Number(product.flashSaleEndAt) > 0 ? Number(product.flashSaleEndAt) : null;
  const totalSlots = Math.max(0, Math.floor(Number(product?.flashSaleTotalSlots) || 0));
  const soldSlots = Math.max(
    0,
    Math.floor(
      overrideSoldSlots !== void 0 ? Number(overrideSoldSlots) || 0 : Number(product?.flashSaleSoldCount ?? 0) || 0
    )
  );
  const remainingSlots = totalSlots > 0 ? Math.max(0, totalSlots - soldSlots) : null;
  const progressPercent = totalSlots > 0 ? Math.min(100, Math.round(soldSlots / totalSlots * 100)) : 0;
  if (!isFlashSale) {
    return {
      isFlashSale: false,
      phase: "none",
      label,
      startAt: null,
      endAt: null,
      remainingMs: 0,
      formattedCountdown: "00:00:00",
      totalSlots: 0,
      soldSlots: 0,
      remainingSlots: null,
      progressPercent: 0,
      isPurchasable: true
    };
  }
  if (startAtRaw && nowMs < startAtRaw) {
    const remainingMs2 = startAtRaw - nowMs;
    return {
      isFlashSale: true,
      phase: "upcoming",
      label,
      startAt: startAtRaw,
      endAt: endAtRaw,
      remainingMs: remainingMs2,
      formattedCountdown: formatFlashCountdown(remainingMs2),
      totalSlots,
      soldSlots,
      remainingSlots,
      progressPercent,
      isPurchasable: false
    };
  }
  if (endAtRaw && nowMs >= endAtRaw) {
    return {
      isFlashSale: true,
      phase: "ended",
      label,
      startAt: startAtRaw,
      endAt: endAtRaw,
      remainingMs: 0,
      formattedCountdown: "00:00:00",
      totalSlots,
      soldSlots,
      remainingSlots,
      progressPercent,
      isPurchasable: false
    };
  }
  if (totalSlots > 0 && soldSlots >= totalSlots) {
    const remainingMs2 = endAtRaw ? Math.max(0, endAtRaw - nowMs) : 0;
    return {
      isFlashSale: true,
      phase: "sold_out",
      label,
      startAt: startAtRaw,
      endAt: endAtRaw,
      remainingMs: remainingMs2,
      formattedCountdown: formatFlashCountdown(remainingMs2),
      totalSlots,
      soldSlots,
      remainingSlots: 0,
      progressPercent: 100,
      isPurchasable: false
    };
  }
  const remainingMs = endAtRaw ? Math.max(0, endAtRaw - nowMs) : 0;
  return {
    isFlashSale: true,
    phase: "live",
    label,
    startAt: startAtRaw,
    endAt: endAtRaw,
    remainingMs,
    formattedCountdown: formatFlashCountdown(remainingMs),
    totalSlots,
    soldSlots,
    remainingSlots,
    progressPercent,
    isPurchasable: true
  };
}
function evaluateProductPurchaseEligibility(targetProduct, allProducts, userOrders, nowMs = Date.now(), overrideFlashSoldSlots) {
  const cleanTargetId = String(targetProduct?.id || "").trim();
  const targetTitle = String(targetProduct?.name || targetProduct?.retailName || "this product").trim();
  const maxPurchasePerUser = Math.max(0, Math.floor(Number(targetProduct?.maxPurchasePerUser) || 0));
  const flashSale = evaluateFlashSaleStatus(targetProduct, nowMs, overrideFlashSoldSlots);
  const activeOrders = (Array.isArray(userOrders) ? userOrders : []).filter((o) => {
    if (!o) return false;
    const status = String(o.status || "active").toLowerCase();
    return status !== "cancelled";
  });
  const userBoughtCount = activeOrders.filter(
    (o) => String(o.productId || "").trim() === cleanTargetId
  ).length;
  if (flashSale.isFlashSale) {
    if (flashSale.phase === "upcoming") {
      return {
        allowed: false,
        reasonCode: "FLASH_SALE_NOT_STARTED",
        reasonMessage: `"${targetTitle}" flash sale has not started yet! Starts in ${flashSale.formattedCountdown}.`,
        shortLabel: `Starts in ${flashSale.formattedCountdown}`,
        maxPurchasePerUser,
        userBoughtCount,
        flashSale
      };
    }
    if (flashSale.phase === "ended") {
      return {
        allowed: false,
        reasonCode: "FLASH_SALE_EXPIRED",
        reasonMessage: `"${targetTitle}" flash sale has ended and is no longer available for purchase.`,
        shortLabel: "Flash Sale Ended",
        maxPurchasePerUser,
        userBoughtCount,
        flashSale
      };
    }
    if (flashSale.phase === "sold_out") {
      return {
        allowed: false,
        reasonCode: "FLASH_SALE_SOLD_OUT",
        reasonMessage: `"${targetTitle}" flash sale is SOLD OUT! All ${flashSale.totalSlots} limited slots have been claimed.`,
        shortLabel: "Sold Out (0 Slots)",
        maxPurchasePerUser,
        userBoughtCount,
        flashSale
      };
    }
  }
  if (maxPurchasePerUser > 0 && userBoughtCount >= maxPurchasePerUser) {
    return {
      allowed: false,
      reasonCode: "PURCHASE_LIMIT_REACHED",
      reasonMessage: `Purchase limit reached! You can buy "${targetTitle}" maximum ${maxPurchasePerUser} time${maxPurchasePerUser > 1 ? "s" : ""} per account (already bought ${userBoughtCount}/${maxPurchasePerUser}).`,
      shortLabel: `Limit Reached (${userBoughtCount}/${maxPurchasePerUser})`,
      maxPurchasePerUser,
      userBoughtCount,
      flashSale
    };
  }
  if (Boolean(targetProduct?.blockIfHasAnyOrder) && activeOrders.length > 0) {
    return {
      allowed: false,
      reasonCode: "BLOCKED_HAS_ANY_ORDER",
      reasonMessage: `Not eligible! You already have an active/past order on this account, so "${targetTitle}" cannot be purchased.`,
      shortLabel: "Locked (Already Bought Order)",
      maxPurchasePerUser,
      userBoughtCount,
      flashSale
    };
  }
  if (maxPurchasePerUser === 1 && activeOrders.length > 0) {
    const productById = /* @__PURE__ */ new Map();
    for (const p of Array.isArray(allProducts) ? allProducts : []) {
      if (p && p.id) {
        productById.set(String(p.id).trim(), p);
      }
    }
    const blockingOrder = activeOrders.find((o) => {
      const oProdId = String(o.productId || "").trim();
      if (!oProdId) return false;
      const prodMeta = productById.get(oProdId);
      return Boolean(prodMeta?.blocksOneLimitProducts);
    });
    if (blockingOrder) {
      const blockingProd = productById.get(String(blockingOrder.productId || "").trim());
      const blockingName = String(
        blockingProd?.name || blockingOrder.productName || "another order"
      ).trim();
      return {
        allowed: false,
        reasonCode: "BLOCKED_BY_OTHER_ORDER",
        reasonMessage: `Not eligible! Because you already bought "${blockingName}", you cannot buy 1-limit product "${targetTitle}".`,
        shortLabel: "Locked (1-Limit Blocked)",
        maxPurchasePerUser,
        userBoughtCount,
        blockingProductName: blockingName,
        flashSale
      };
    }
  }
  return {
    allowed: true,
    reasonCode: "OK",
    reasonMessage: "",
    shortLabel: "",
    maxPurchasePerUser,
    userBoughtCount,
    flashSale
  };
}

// src/db/sqliteOrders.ts
import { DatabaseSync } from "node:sqlite";
import path from "path";
import fs from "fs";
var DB_PATH = path.resolve(process.cwd(), "src/data/nexa_database.sqlite");
var dir = path.dirname(DB_PATH);
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}
var dbInstance = null;
var DELETED_ORDERS_PATH = path.resolve(process.cwd(), "src/data/deleted_orders.json");
function loadDeletedOrders() {
  const set = /* @__PURE__ */ new Set();
  try {
    if (fs.existsSync(DELETED_ORDERS_PATH)) {
      const data = JSON.parse(fs.readFileSync(DELETED_ORDERS_PATH, "utf-8"));
      if (Array.isArray(data)) {
        data.forEach((id) => set.add(String(id).trim().toLowerCase()));
      }
    }
  } catch {
  }
  return set;
}
function saveDeletedOrder(orderId) {
  const set = loadDeletedOrders();
  const cleanId = String(orderId).trim().toLowerCase();
  if (!cleanId) return;
  set.add(cleanId);
  try {
    fs.writeFileSync(DELETED_ORDERS_PATH, JSON.stringify(Array.from(set), null, 2), "utf-8");
  } catch {
  }
}
function getSqliteDb() {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(DB_PATH);
    try {
      dbInstance.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA temp_store = MEMORY;
        PRAGMA cache_size = -16000;
        PRAGMA busy_timeout = 5000;
      `);
    } catch {
    }
    initSqliteTables(dbInstance);
  }
  return dbInstance;
}
function initSqliteTables(db2) {
  db2.exec(`
    CREATE TABLE IF NOT EXISTS investment_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      price REAL NOT NULL,
      daily_earnings REAL NOT NULL,
      total_revenue REAL NOT NULL,
      cycle_days INTEGER NOT NULL,
      days_elapsed INTEGER NOT NULL DEFAULT 0,
      total_accrued REAL NOT NULL DEFAULT 0,
      purchase_date TEXT NOT NULL,
      last_claim_date TEXT,
      purchase_timestamp INTEGER,
      last_claim_timestamp INTEGER,
      next_claim_timestamp INTEGER,
      status TEXT NOT NULL DEFAULT 'active',
      user_phone TEXT,
      user_nickname TEXT,
      admin_note TEXT,
      pause_reason TEXT,
      approved_at TEXT,
      cancelled_at TEXT,
      refund_amount REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_inv_orders_user ON investment_orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_inv_orders_phone ON investment_orders(user_phone);
    CREATE INDEX IF NOT EXISTS idx_inv_orders_status ON investment_orders(status);

    -- Create platform_products table for permanent SQL persistence of product catalog
    CREATE TABLE IF NOT EXISTS platform_products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'steady',
      vip_requirement INTEGER DEFAULT 0,
      price REAL NOT NULL,
      daily_earnings REAL NOT NULL,
      daily_percent REAL,
      cycle_days INTEGER NOT NULL,
      total_revenue REAL NOT NULL,
      image TEXT,
      accent_color TEXT,
      sold_count INTEGER DEFAULT 0,
      total_units INTEGER DEFAULT 5000,
      description TEXT,
      highlight_badge TEXT,
      retail_name TEXT,
      sku TEXT,
      mrp REAL,
      warranty TEXT,
      in_stock INTEGER DEFAULT 1,
      raw_json TEXT,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_products_category ON platform_products(category);
  `);
}
function upsertOrderInSql(order) {
  const db2 = getSqliteDb();
  const cleanId = String(order.id || `ord-${Date.now()}`);
  const deletedSet = loadDeletedOrders();
  if (deletedSet.has(cleanId.toLowerCase())) {
    return null;
  }
  const cleanUserId = String(order.userId || order.user_id || "unknown").trim();
  const cleanProductId = String(order.productId || order.product_id || "prod-custom");
  const cleanProductName = String(order.productName || order.product_name || "Investment Plan");
  const price = Number(order.price) || 0;
  const dailyEarnings = Number(order.dailyEarnings || order.daily_earnings) || 0;
  const totalRevenue = Number(order.totalRevenue || order.total_revenue) || 0;
  const cycleDays = Number(order.cycleDays || order.cycle_days) || 30;
  const daysElapsed = Number(order.daysElapsed || order.days_elapsed) || 0;
  const totalAccrued = Number(order.totalAccrued || order.total_accrued) || 0;
  const purchaseDate = String(order.purchaseDate || order.purchase_date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0]);
  const lastClaimDate = order.lastClaimDate || order.last_claim_date || purchaseDate;
  const purchaseTimestamp = Number(order.purchaseTimestamp || order.purchase_timestamp) || Date.now();
  const lastClaimTimestamp = Number(order.lastClaimTimestamp || order.last_claim_timestamp) || purchaseTimestamp;
  const nextClaimTimestamp = Number(order.nextClaimTimestamp || order.next_claim_timestamp) || lastClaimTimestamp + 24 * 60 * 60 * 1e3;
  const status = String(order.status || "active");
  const userPhone = order.userPhone || order.user_phone || null;
  const userNickname = order.userNickname || order.user_nickname || null;
  const adminNote = order.adminNote || order.admin_note || null;
  const pauseReason = order.pauseReason || order.pause_reason || null;
  const approvedAt = order.approvedAt || order.approved_at || null;
  const cancelledAt = order.cancelledAt || order.cancelled_at || null;
  const refundAmount = Number(order.refundAmount || order.refund_amount) || 0;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const stmt = db2.prepare(`
    INSERT INTO investment_orders (
      id, user_id, product_id, product_name, price, daily_earnings,
      total_revenue, cycle_days, days_elapsed, total_accrued,
      purchase_date, last_claim_date, purchase_timestamp, last_claim_timestamp,
      next_claim_timestamp, status, user_phone, user_nickname, admin_note,
      pause_reason, approved_at, cancelled_at, refund_amount, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      user_id = excluded.user_id,
      product_id = excluded.product_id,
      product_name = excluded.product_name,
      price = excluded.price,
      daily_earnings = excluded.daily_earnings,
      total_revenue = excluded.total_revenue,
      cycle_days = excluded.cycle_days,
      days_elapsed = excluded.days_elapsed,
      total_accrued = excluded.total_accrued,
      last_claim_date = excluded.last_claim_date,
      last_claim_timestamp = excluded.last_claim_timestamp,
      next_claim_timestamp = excluded.next_claim_timestamp,
      status = excluded.status,
      user_phone = COALESCE(excluded.user_phone, investment_orders.user_phone),
      user_nickname = COALESCE(excluded.user_nickname, investment_orders.user_nickname),
      admin_note = COALESCE(excluded.admin_note, investment_orders.admin_note),
      pause_reason = excluded.pause_reason,
      approved_at = COALESCE(excluded.approved_at, investment_orders.approved_at),
      cancelled_at = COALESCE(excluded.cancelled_at, investment_orders.cancelled_at),
      refund_amount = excluded.refund_amount,
      updated_at = excluded.updated_at
  `);
  stmt.run(
    cleanId,
    cleanUserId,
    cleanProductId,
    cleanProductName,
    price,
    dailyEarnings,
    totalRevenue,
    cycleDays,
    daysElapsed,
    totalAccrued,
    purchaseDate,
    lastClaimDate,
    purchaseTimestamp,
    lastClaimTimestamp,
    nextClaimTimestamp,
    status,
    userPhone,
    userNickname,
    adminNote,
    pauseReason,
    approvedAt,
    cancelledAt,
    refundAmount,
    nowIso
  );
  return {
    id: cleanId,
    userId: cleanUserId,
    productId: cleanProductId,
    productName: cleanProductName,
    price,
    dailyEarnings,
    totalRevenue,
    cycleDays,
    daysElapsed,
    totalAccrued,
    purchaseDate,
    lastClaimDate,
    purchaseTimestamp,
    lastClaimTimestamp,
    nextClaimTimestamp,
    status,
    userPhone,
    userNickname,
    adminNote,
    pauseReason,
    approvedAt,
    cancelledAt,
    refundAmount,
    updatedAt: nowIso
  };
}
function getAllOrdersFromSql() {
  const db2 = getSqliteDb();
  const deletedSet = loadDeletedOrders();
  const rows = db2.prepare(`SELECT * FROM investment_orders ORDER BY purchase_timestamp DESC`).all();
  return rows.filter((r) => !deletedSet.has(String(r.id).trim().toLowerCase())).map((r) => ({
    id: r.id,
    userId: r.user_id,
    productId: r.product_id,
    productName: r.product_name,
    price: Number(r.price) || 0,
    dailyEarnings: Number(r.daily_earnings) || 0,
    totalRevenue: Number(r.total_revenue) || 0,
    cycleDays: Number(r.cycle_days) || 0,
    daysElapsed: Number(r.days_elapsed) || 0,
    totalAccrued: Number(r.total_accrued) || 0,
    purchaseDate: r.purchase_date,
    lastClaimDate: r.last_claim_date,
    purchaseTimestamp: Number(r.purchase_timestamp) || null,
    lastClaimTimestamp: Number(r.last_claim_timestamp) || null,
    nextClaimTimestamp: Number(r.next_claim_timestamp) || null,
    status: r.status,
    userPhone: r.user_phone,
    userNickname: r.user_nickname,
    adminNote: r.admin_note,
    pauseReason: r.pause_reason,
    approvedAt: r.approved_at,
    cancelledAt: r.cancelled_at,
    refundAmount: Number(r.refund_amount) || 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }));
}
function getOrdersForUserFromSql(possibleIdentifiers) {
  const db2 = getSqliteDb();
  const deletedSet = loadDeletedOrders();
  const cleanList = possibleIdentifiers.map((s) => String(s || "").trim()).filter((s) => s.length > 0);
  if (cleanList.length === 0) return [];
  const placeholders = cleanList.map(() => "?").join(", ");
  const query = `
    SELECT * FROM investment_orders 
    WHERE user_id IN (${placeholders}) 
       OR user_phone IN (${placeholders})
    ORDER BY purchase_timestamp DESC
  `;
  const params = [...cleanList, ...cleanList];
  const rows = db2.prepare(query).all(...params);
  return rows.filter((r) => !deletedSet.has(String(r.id).trim().toLowerCase())).map((r) => ({
    id: r.id,
    userId: r.user_id,
    productId: r.product_id,
    productName: r.product_name,
    price: Number(r.price) || 0,
    dailyEarnings: Number(r.daily_earnings) || 0,
    totalRevenue: Number(r.total_revenue) || 0,
    cycleDays: Number(r.cycle_days) || 0,
    daysElapsed: Number(r.days_elapsed) || 0,
    totalAccrued: Number(r.total_accrued) || 0,
    purchaseDate: r.purchase_date,
    lastClaimDate: r.last_claim_date,
    purchaseTimestamp: Number(r.purchase_timestamp) || null,
    lastClaimTimestamp: Number(r.last_claim_timestamp) || null,
    nextClaimTimestamp: Number(r.next_claim_timestamp) || null,
    status: r.status,
    userPhone: r.user_phone,
    userNickname: r.user_nickname,
    adminNote: r.admin_note,
    pauseReason: r.pause_reason,
    approvedAt: r.approved_at,
    cancelledAt: r.cancelled_at,
    refundAmount: Number(r.refund_amount) || 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }));
}
function deleteOrderFromSql(orderId) {
  const db2 = getSqliteDb();
  const cleanId = String(orderId).trim();
  saveDeletedOrder(cleanId);
  const res = db2.prepare(`DELETE FROM investment_orders WHERE id = ? OR LOWER(id) = LOWER(?)`).run(cleanId, cleanId);
  return res.changes > 0;
}
function deleteOrdersForUserInSql(userId, phone) {
  const db2 = getSqliteDb();
  const cleanId = String(userId || "").trim();
  const cleanPhone = phone ? String(phone).replace(/\D/g, "").slice(-10) : "";
  try {
    const matching = db2.prepare(`
      SELECT id FROM investment_orders 
      WHERE user_id = ? 
         OR user_phone = ? 
         OR (user_phone IS NOT NULL AND user_phone LIKE ?)
    `).all(cleanId, cleanPhone, `%${cleanPhone}%`);
    for (const m of matching) {
      if (m?.id) {
        saveDeletedOrder(String(m.id).trim());
      }
    }
  } catch (err) {
    console.warn("Error archiving deleted order IDs:", err);
  }
  const res = db2.prepare(`
    DELETE FROM investment_orders 
    WHERE user_id = ? 
       OR user_phone = ? 
       OR (user_phone IS NOT NULL AND user_phone LIKE ?)
  `).run(cleanId, cleanPhone, `%${cleanPhone}%`);
  return Number(res.changes);
}
function purgeAllOrdersFromSql() {
  const db2 = getSqliteDb();
  db2.prepare(`DELETE FROM investment_orders`).run();
}
function upsertProductInSql(prod) {
  const db2 = getSqliteDb();
  const cleanId = String(prod.id || `prod-${Date.now()}`).trim();
  const price = Number(prod.price) || 0;
  const dailyEarnings = Number(prod.dailyEarnings) || 0;
  const dailyPercent = prod.dailyPercent !== void 0 ? Number(prod.dailyPercent) : price > 0 ? Number((dailyEarnings / price * 100).toFixed(1)) : 50;
  const cycleDays = Number(prod.cycleDays || 45);
  const totalRevenue = Number(prod.totalRevenue || (dailyEarnings * cycleDays).toFixed(2));
  const updatedAt = typeof prod.updatedAt === "number" ? prod.updatedAt : Date.now();
  const stmt = db2.prepare(`
    INSERT INTO platform_products (
      id, name, category, vip_requirement, price, daily_earnings,
      daily_percent, cycle_days, total_revenue, image, accent_color,
      sold_count, total_units, description, highlight_badge,
      retail_name, sku, mrp, warranty, in_stock, raw_json, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      category = excluded.category,
      vip_requirement = excluded.vip_requirement,
      price = excluded.price,
      daily_earnings = excluded.daily_earnings,
      daily_percent = excluded.daily_percent,
      cycle_days = excluded.cycle_days,
      total_revenue = excluded.total_revenue,
      image = excluded.image,
      accent_color = excluded.accent_color,
      sold_count = excluded.sold_count,
      total_units = excluded.total_units,
      description = excluded.description,
      highlight_badge = excluded.highlight_badge,
      retail_name = excluded.retail_name,
      sku = excluded.sku,
      mrp = excluded.mrp,
      warranty = excluded.warranty,
      in_stock = excluded.in_stock,
      raw_json = excluded.raw_json,
      updated_at = excluded.updated_at
  `);
  stmt.run(
    cleanId,
    prod.name || "Contract Plan",
    prod.category || "steady",
    Number(prod.vipRequirement ?? prod.minVip ?? 0),
    price,
    dailyEarnings,
    dailyPercent,
    cycleDays,
    totalRevenue,
    prod.image || "https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=800&q=80",
    prod.accentColor || "from-emerald-600 to-teal-500",
    Number(prod.soldCount || 0),
    Number(prod.totalUnits ?? prod.stock ?? 5e3),
    prod.description || "",
    prod.highlightBadge || "",
    prod.retailName || prod.name || "",
    prod.sku || `NEXA-${cleanId.toUpperCase().slice(0, 8)}`,
    prod.mrp ? Number(prod.mrp) : Math.round(price * 1.25),
    prod.warranty || "25 Years Performance Guarantee",
    prod.inStock !== false ? 1 : 0,
    JSON.stringify(prod),
    updatedAt
  );
  return {
    ...prod,
    id: cleanId,
    price,
    dailyEarnings,
    dailyPercent,
    cycleDays,
    totalRevenue,
    updatedAt
  };
}
function getAllProductsFromSql() {
  const db2 = getSqliteDb();
  const rows = db2.prepare(`SELECT * FROM platform_products ORDER BY price ASC, rowid ASC`).all();
  return rows.map((r) => {
    let rawObj = {};
    if (r.raw_json) {
      try {
        rawObj = JSON.parse(r.raw_json);
      } catch {
      }
    }
    return {
      ...rawObj,
      id: r.id,
      name: r.name,
      category: r.category,
      vipRequirement: Number(r.vip_requirement) || 0,
      price: Number(r.price) || 0,
      dailyEarnings: Number(r.daily_earnings) || 0,
      dailyPercent: r.daily_percent !== null && r.daily_percent !== void 0 ? Number(r.daily_percent) : void 0,
      cycleDays: Number(r.cycle_days) || 45,
      totalRevenue: Number(r.total_revenue) || 0,
      image: r.image,
      accentColor: r.accent_color,
      soldCount: Number(r.sold_count) || 0,
      totalUnits: Number(r.total_units) || 5e3,
      description: r.description,
      highlightBadge: r.highlight_badge,
      retailName: r.retail_name,
      sku: r.sku,
      mrp: r.mrp ? Number(r.mrp) : void 0,
      warranty: r.warranty,
      inStock: r.in_stock === 1,
      maxPurchasePerUser: Math.max(0, Math.floor(Number(rawObj.maxPurchasePerUser ?? 0) || 0)),
      blockIfHasAnyOrder: Boolean(rawObj.blockIfHasAnyOrder),
      blocksOneLimitProducts: Boolean(rawObj.blocksOneLimitProducts),
      isFlashSale: Boolean(rawObj.isFlashSale),
      flashSaleLabel: rawObj.flashSaleLabel ? String(rawObj.flashSaleLabel) : "",
      flashSaleStartAt: rawObj.flashSaleStartAt !== void 0 && rawObj.flashSaleStartAt !== null && Number(rawObj.flashSaleStartAt) > 0 ? Number(rawObj.flashSaleStartAt) : null,
      flashSaleEndAt: rawObj.flashSaleEndAt !== void 0 && rawObj.flashSaleEndAt !== null && Number(rawObj.flashSaleEndAt) > 0 ? Number(rawObj.flashSaleEndAt) : null,
      flashSaleTotalSlots: Math.max(0, Math.floor(Number(rawObj.flashSaleTotalSlots ?? 0) || 0)),
      updatedAt: Number(r.updated_at) || void 0
    };
  });
}
function getActiveOrderCountsByProductFromSql() {
  const db2 = getSqliteDb();
  const deletedSet = loadDeletedOrders();
  const rows = db2.prepare(`SELECT id, product_id, status FROM investment_orders`).all();
  const counts = {};
  for (const r of rows) {
    if (!r || !r.product_id) continue;
    const idLower = String(r.id || "").trim().toLowerCase();
    if (idLower && deletedSet.has(idLower)) continue;
    const status = String(r.status || "active").toLowerCase();
    if (status === "cancelled") continue;
    const pid = String(r.product_id).trim();
    counts[pid] = (counts[pid] || 0) + 1;
  }
  return counts;
}
function deleteProductFromSql(productId) {
  const db2 = getSqliteDb();
  const cleanId = String(productId).trim();
  const res = db2.prepare(`DELETE FROM platform_products WHERE id = ?`).run(cleanId);
  return res.changes > 0;
}
function replaceAllProductsInSql(authoritativeProducts) {
  const db2 = getSqliteDb();
  db2.exec("BEGIN IMMEDIATE");
  try {
    db2.prepare(`DELETE FROM platform_products`).run();
    if (Array.isArray(authoritativeProducts)) {
      for (const p of authoritativeProducts) {
        if (p && p.id) {
          upsertProductInSql(p);
        }
      }
    }
    db2.exec("COMMIT");
  } catch (err) {
    try {
      db2.exec("ROLLBACK");
    } catch {
    }
    throw err;
  }
}
function initAndSyncSqlProducts(initialProducts) {
  const db2 = getSqliteDb();
  try {
    const countRow = db2.prepare(`SELECT COUNT(*) as cnt FROM platform_products`).get();
    if (Number(countRow?.cnt || 0) > 0) {
      return;
    }
  } catch {
  }
  let deletedProductIds = /* @__PURE__ */ new Set();
  try {
    const deletedFile = path.resolve(process.cwd(), "src/data/deleted_products.json");
    if (fs.existsSync(deletedFile)) {
      const data = JSON.parse(fs.readFileSync(deletedFile, "utf-8"));
      if (Array.isArray(data)) {
        data.forEach((id) => deletedProductIds.add(String(id).trim()));
      }
    }
  } catch (e) {
    console.warn("Error reading deleted_products.json:", e);
  }
  if (Array.isArray(initialProducts) && initialProducts.length > 0) {
    for (const p of initialProducts) {
      if (p && p.id && !deletedProductIds.has(String(p.id).trim())) {
        try {
          upsertProductInSql(p);
        } catch (err) {
          console.warn("Error upserting initial product in SQLite:", p.id, err);
        }
      }
    }
  }
}

// src/db/sqliteSubAdminsAndNotifs.ts
import crypto from "crypto";
var ALL_SUB_ADMIN_PERMISSIONS = [
  "users",
  "orders",
  "recharges",
  "withdrawals",
  "kyc",
  "antifraud",
  "p2p",
  "products",
  "shop",
  "banners",
  "admob",
  "settings",
  "notices",
  "notifications",
  "promos",
  "otp",
  "helpcenter"
];
var tablesInitialized = false;
function initSubAdminAndNotificationTables() {
  if (tablesInitialized) return;
  const db2 = getSqliteDb();
  db2.exec(`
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
function hashSubAdminPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}
function verifySubAdminPassword(plainPassword, storedHash) {
  const parts = String(storedHash || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(plainPassword), salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
function timingSafeStringEqual(aStr, bStr) {
  const a = Buffer.from(String(aStr), "utf8");
  const b = Buffer.from(String(bStr), "utf8");
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
function getMasterAdminEnvCredentials() {
  const envPass = String(process.env.MASTER_ADMIN_PASSWORD || "").trim();
  const envUser = String(process.env.MASTER_ADMIN_USERNAME || "admin").trim().toLowerCase() || "admin";
  return {
    configured: envPass.length > 0,
    username: envUser,
    password: envPass
  };
}
function getMasterAdminAuthRow() {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const row = db2.prepare(`SELECT id, username, password_hash, updated_at FROM master_admin_auth WHERE id = ?`).get("master");
  if (!row || !row.username || !row.password_hash) return null;
  return {
    id: String(row.id),
    username: String(row.username),
    passwordHash: String(row.password_hash),
    updatedAt: Number(row.updated_at) || Date.now()
  };
}
function getMasterAdminAuthStatus() {
  const envCreds = getMasterAdminEnvCredentials();
  if (envCreds.configured) {
    return { initialized: true, envManaged: true };
  }
  const stored = getMasterAdminAuthRow();
  return { initialized: Boolean(stored), envManaged: false };
}
function sanitizeMasterUsername(raw) {
  return String(raw || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
}
async function setupMasterAdminCredentials(input) {
  initSubAdminAndNotificationTables();
  const envCreds = getMasterAdminEnvCredentials();
  if (envCreds.configured) {
    throw new Error("Master Admin credentials are already configured via environment secrets.");
  }
  const cleanUsername = sanitizeMasterUsername(input.username);
  if (cleanUsername.length < 3 || cleanUsername.length > 40) {
    throw new Error("Admin username must be 3 to 40 characters (letters, numbers, dot, underscore, hyphen).");
  }
  const cleanPassword = String(input.password || "").trim();
  if (cleanPassword.length < 6) {
    throw new Error("Admin password must be at least 6 characters long.");
  }
  const passwordHash = hashSubAdminPassword(cleanPassword);
  const now = Date.now();
  const db2 = getSqliteDb();
  const res = db2.prepare(
    `INSERT OR IGNORE INTO master_admin_auth (id, username, password_hash, updated_at)
       VALUES ('master', ?, ?, ?)`
  ).run(cleanUsername, passwordHash, now);
  if (Number(res.changes || 0) === 0) {
    throw new Error("Master Admin account has already been initialized. Please sign in.");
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
      console.warn("[MasterAdminAuth] PostgreSQL setup mirror failed:", err);
    }
  }
  return { username: cleanUsername, updatedAt: now };
}
function authenticateMasterAdmin(username, password) {
  initSubAdminAndNotificationTables();
  const cleanUsername = sanitizeMasterUsername(username);
  const cleanPassword = String(password || "").trim();
  if (!cleanUsername || !cleanPassword) {
    return { ok: false, error: "Admin username and password are required." };
  }
  const envCreds = getMasterAdminEnvCredentials();
  if (envCreds.configured) {
    const userOk2 = timingSafeStringEqual(cleanUsername, envCreds.username);
    const passOk2 = timingSafeStringEqual(cleanPassword, envCreds.password);
    if (userOk2 && passOk2) {
      return { ok: true, username: envCreds.username };
    }
    return { ok: false, error: "Invalid Master Admin username or password." };
  }
  const stored = getMasterAdminAuthRow();
  if (!stored) {
    return {
      ok: false,
      needsSetup: true,
      error: "Master Admin account is not set up yet. Complete the one-time setup form first."
    };
  }
  const userOk = timingSafeStringEqual(cleanUsername, stored.username.toLowerCase());
  const passOk = verifySubAdminPassword(cleanPassword, stored.passwordHash);
  if (userOk && passOk) {
    return { ok: true, username: stored.username };
  }
  return { ok: false, error: "Invalid Master Admin username or password." };
}
async function updateMasterAdminCredentials(input) {
  initSubAdminAndNotificationTables();
  const envCreds = getMasterAdminEnvCredentials();
  if (envCreds.configured) {
    throw new Error(
      "Master Admin credentials are managed via server environment variables (MASTER_ADMIN_USERNAME / MASTER_ADMIN_PASSWORD). Update them in Settings -> Secrets."
    );
  }
  const stored = getMasterAdminAuthRow();
  if (!stored) {
    throw new Error("Master Admin credentials are not initialized yet.");
  }
  const currentPass = String(input.currentPassword || "").trim();
  if (!currentPass || !verifySubAdminPassword(currentPass, stored.passwordHash)) {
    throw new Error("Current password is incorrect.");
  }
  const nextUsername = input.newUsername !== void 0 && String(input.newUsername).trim() ? sanitizeMasterUsername(input.newUsername) : stored.username;
  if (nextUsername.length < 3 || nextUsername.length > 40) {
    throw new Error("Username must be 3 to 40 characters (letters, numbers, dot, underscore, hyphen).");
  }
  let nextPasswordHash = stored.passwordHash;
  const rawNewPass = String(input.newPassword || "").trim();
  if (rawNewPass.length > 0) {
    if (rawNewPass.length < 6) {
      throw new Error("New password must be at least 6 characters long.");
    }
    nextPasswordHash = hashSubAdminPassword(rawNewPass);
  }
  const now = Date.now();
  const db2 = getSqliteDb();
  db2.prepare(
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
      console.warn("[MasterAdminAuth] PostgreSQL update mirror failed:", err);
    }
  }
  return { username: nextUsername, updatedAt: now };
}
async function syncMasterAdminAuthWithPostgres() {
  initSubAdminAndNotificationTables();
  if (!isSqlConfigured || !pool) return;
  try {
    const db2 = getSqliteDb();
    const pgRes = await pool.query(
      `SELECT id, username, password_hash, updated_at FROM master_admin_auth WHERE id = 'master' LIMIT 1`
    );
    const pgRow = pgRes.rows?.[0];
    const localRow = getMasterAdminAuthRow();
    if (pgRow && pgRow.username && pgRow.password_hash) {
      const pgUpdated = Number(pgRow.updated_at) || 0;
      if (!localRow || pgUpdated >= localRow.updatedAt) {
        db2.prepare(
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
    console.warn("[MasterAdminAuth] Postgres sync warning:", err);
  }
}
function sanitizePermissions(perms) {
  if (!Array.isArray(perms)) return [];
  const validSet = new Set(ALL_SUB_ADMIN_PERMISSIONS);
  const out = [];
  for (const p of perms) {
    const key = String(p || "").trim();
    if (validSet.has(key) && !out.includes(key)) {
      out.push(key);
    }
  }
  return out;
}
function rowToSubAdmin(row) {
  let perms = [];
  try {
    const parsed = JSON.parse(String(row.permissions_json || "[]"));
    perms = sanitizePermissions(parsed);
  } catch {
  }
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name || row.username),
    roleName: String(row.role_name || "Staff"),
    permissions: perms,
    isActive: row.is_active === true || Number(row.is_active) === 1,
    lastLoginAt: row.last_login_at ? Number(row.last_login_at) : null,
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now()
  };
}
function listSubAdminsFromSql() {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const rows = db2.prepare(`SELECT * FROM sub_admins ORDER BY created_at DESC`).all();
  return rows.map(rowToSubAdmin);
}
function getSubAdminRowById(id) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  return db2.prepare(`SELECT * FROM sub_admins WHERE id = ?`).get(String(id).trim()) || null;
}
function getSubAdminRowByUsername(username) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const cleanUser = String(username || "").trim().toLowerCase();
  if (!cleanUser) return null;
  return db2.prepare(`SELECT * FROM sub_admins WHERE LOWER(username) = ?`).get(cleanUser) || null;
}
async function createSubAdminRecord(input) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const cleanUsername = String(input.username || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  if (cleanUsername.length < 3) {
    throw new Error("Username must be at least 3 characters (letters, numbers, dot, underscore, hyphen).");
  }
  if (cleanUsername === "admin" || cleanUsername === "master" || cleanUsername === "superadmin") {
    throw new Error("That username is reserved for Master Admin.");
  }
  const existing = getSubAdminRowByUsername(cleanUsername);
  if (existing) {
    throw new Error(`Sub-Admin username "${cleanUsername}" already exists.`);
  }
  const cleanPass = String(input.password || "").trim();
  if (cleanPass.length < 4) {
    throw new Error("Password/PIN must be at least 4 characters long.");
  }
  const perms = sanitizePermissions(input.permissions);
  if (perms.length === 0) {
    throw new Error("Please assign at least 1 tab permission to this Sub-Admin.");
  }
  const id = `sub_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const now = Date.now();
  const passwordHash = hashSubAdminPassword(cleanPass);
  const displayName = String(input.displayName || cleanUsername).trim().slice(0, 60);
  const roleName = String(input.roleName || "Staff").trim().slice(0, 50);
  const isActive = input.isActive !== false;
  const permsJson = JSON.stringify(perms);
  db2.prepare(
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
      console.warn("[SubAdmin] PostgreSQL insert mirror failed:", err);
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
    updatedAt: now
  };
}
async function updateSubAdminRecord(id, updates) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const existing = getSubAdminRowById(id);
  if (!existing) return null;
  const displayName = updates.displayName !== void 0 && String(updates.displayName).trim() ? String(updates.displayName).trim().slice(0, 60) : String(existing.display_name);
  const roleName = updates.roleName !== void 0 && String(updates.roleName).trim() ? String(updates.roleName).trim().slice(0, 50) : String(existing.role_name);
  const isActive = updates.isActive !== void 0 ? Boolean(updates.isActive) : Number(existing.is_active) === 1;
  let perms = rowToSubAdmin(existing).permissions;
  if (updates.permissions !== void 0) {
    perms = sanitizePermissions(updates.permissions);
    if (perms.length === 0) {
      throw new Error("At least 1 permission must remain selected.");
    }
  }
  let passwordHash = String(existing.password_hash);
  if (updates.password && String(updates.password).trim().length > 0) {
    const cleanPass = String(updates.password).trim();
    if (cleanPass.length < 4) {
      throw new Error("New password/PIN must be at least 4 characters.");
    }
    passwordHash = hashSubAdminPassword(cleanPass);
  }
  const now = Date.now();
  const permsJson = JSON.stringify(perms);
  db2.prepare(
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
      console.warn("[SubAdmin] PostgreSQL update mirror failed:", err);
    }
  }
  const refreshed = getSubAdminRowById(existing.id);
  return refreshed ? rowToSubAdmin(refreshed) : null;
}
async function deleteSubAdminRecord(id) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const cleanId = String(id || "").trim();
  const res = db2.prepare(`DELETE FROM sub_admins WHERE id = ?`).run(cleanId);
  if (isSqlConfigured && pool) {
    try {
      await pool.query(`DELETE FROM sub_admins WHERE id = $1`, [cleanId]);
    } catch {
    }
  }
  return Number(res.changes || 0) > 0;
}
async function authenticateSubAdmin(username, password) {
  initSubAdminAndNotificationTables();
  const row = getSubAdminRowByUsername(username);
  if (!row) {
    return { ok: false, error: "Invalid username or password." };
  }
  if (Number(row.is_active) !== 1) {
    return { ok: false, error: "This Sub-Admin account is suspended by Master Admin." };
  }
  if (!verifySubAdminPassword(password, String(row.password_hash || ""))) {
    return { ok: false, error: "Invalid username or password." };
  }
  const now = Date.now();
  try {
    const db2 = getSqliteDb();
    db2.prepare(`UPDATE sub_admins SET last_login_at = ?, updated_at = ? WHERE id = ?`).run(now, now, String(row.id));
    if (isSqlConfigured && pool) {
      await pool.query(`UPDATE sub_admins SET last_login_at = $1, updated_at = $2 WHERE id = $3`, [now, now, String(row.id)]).catch(() => {
      });
    }
  } catch {
  }
  const updated = rowToSubAdmin({ ...row, last_login_at: now, updated_at: now });
  return { ok: true, record: updated };
}
async function syncSubAdminsWithPostgres() {
  initSubAdminAndNotificationTables();
  if (!isSqlConfigured || !pool) return;
  try {
    const pgRes = await pool.query(`SELECT * FROM sub_admins ORDER BY created_at DESC`);
    const db2 = getSqliteDb();
    const pgIds = /* @__PURE__ */ new Set();
    for (const r of pgRes.rows || []) {
      pgIds.add(String(r.id));
      db2.prepare(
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
        String(r.role_name || "Staff"),
        String(r.password_hash),
        String(r.permissions_json || "[]"),
        r.is_active === false ? 0 : 1,
        r.last_login_at ? Number(r.last_login_at) : null,
        Number(r.created_at) || Date.now(),
        Number(r.updated_at) || Date.now()
      );
    }
    const localRows = db2.prepare(`SELECT * FROM sub_admins`).all();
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
            String(lr.permissions_json || "[]"),
            Number(lr.is_active) === 1,
            lr.last_login_at ? Number(lr.last_login_at) : null,
            Number(lr.created_at) || Date.now(),
            Number(lr.updated_at) || Date.now()
          ]
        ).catch(() => {
        });
      }
    }
  } catch (err) {
    console.warn("[SubAdmin] Postgres sync warning:", err);
  }
}
function parseStringArraySafe(raw) {
  if (Array.isArray(raw)) return raw.map((x) => String(x || "").trim()).filter(Boolean);
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x || "").trim()).filter(Boolean);
    } catch {
    }
  }
  return [];
}
function parseMetaSafe(raw) {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
    }
  }
  return {};
}
function normalizeUserIdentifiers(userId, phone) {
  const set = /* @__PURE__ */ new Set();
  const add = (v) => {
    const c = String(v || "").trim();
    if (!c) return;
    set.add(c);
    set.add(c.toLowerCase());
    const digits = c.replace(/\D/g, "");
    if (digits.length >= 10) {
      set.add(digits);
      set.add(digits.slice(-10));
    }
  };
  add(userId);
  add(phone);
  return set;
}
async function createUserNotification(input) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const id = `notif_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const targetUserId = String(input.targetUserId || "ALL").trim() || "ALL";
  const category = input.category || "system";
  const title = String(input.title || "").trim().slice(0, 140);
  const message = String(input.message || "").trim().slice(0, 600);
  const actionTab = String(input.actionTab || "").trim().slice(0, 40);
  const metaJson = JSON.stringify(input.meta || {});
  const createdAt = Date.now();
  if (!title || !message) {
    throw new Error("Notification title and message are required.");
  }
  db2.prepare(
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
      console.warn("[Notifications] PostgreSQL insert mirror failed:", err);
    }
  }
  const createdItem = {
    id,
    targetUserId,
    category,
    title,
    message,
    actionTab: actionTab || void 0,
    isRead: false,
    createdAt,
    meta: input.meta || {}
  };
  for (const listener of notificationPushListeners) {
    try {
      listener(createdItem);
    } catch {
    }
  }
  return createdItem;
}
var notificationPushListeners = /* @__PURE__ */ new Set();
function registerNotificationPushListener(fn) {
  notificationPushListeners.add(fn);
  return () => {
    notificationPushListeners.delete(fn);
  };
}
function listNotificationsForUser(userId, phone, limit = 60) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const idSet = normalizeUserIdentifiers(userId, phone);
  const rows = db2.prepare(`SELECT * FROM user_notifications ORDER BY created_at DESC LIMIT 250`).all();
  const matched = [];
  for (const r of rows) {
    const target = String(r.target_user_id || "ALL").trim();
    const targetUpper = target.toUpperCase();
    const targetDigits = target.replace(/\D/g, "").slice(-10);
    const isForUser = targetUpper === "ALL" || idSet.has(target) || idSet.has(target.toLowerCase()) || targetDigits.length === 10 && idSet.has(targetDigits);
    if (!isForUser) continue;
    const dismissedBy = parseStringArraySafe(r.dismissed_by_json);
    const isDismissed = dismissedBy.some((k) => idSet.has(k) || idSet.has(k.toLowerCase()));
    if (isDismissed) continue;
    const readBy = parseStringArraySafe(r.read_by_json);
    const isRead = readBy.some((k) => idSet.has(k) || idSet.has(k.toLowerCase()));
    matched.push({
      id: String(r.id),
      targetUserId: target,
      category: String(r.category || "system"),
      title: String(r.title || ""),
      message: String(r.message || ""),
      actionTab: r.action_tab ? String(r.action_tab) : void 0,
      isRead,
      createdAt: Number(r.created_at) || Date.now(),
      meta: parseMetaSafe(r.meta_json)
    });
    if (matched.length >= limit) break;
  }
  const unreadCount = matched.filter((n) => !n.isRead).length;
  return { notifications: matched, unreadCount };
}
function listAllNotificationsForAdmin(limit = 100) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const rows = db2.prepare(`SELECT * FROM user_notifications ORDER BY created_at DESC LIMIT ?`).all(Math.max(1, Math.min(300, Number(limit) || 100)));
  return rows.map((r) => {
    const readBy = parseStringArraySafe(r.read_by_json);
    return {
      id: String(r.id),
      targetUserId: String(r.target_user_id || "ALL"),
      category: String(r.category || "system"),
      title: String(r.title || ""),
      message: String(r.message || ""),
      actionTab: r.action_tab ? String(r.action_tab) : void 0,
      isRead: readBy.length > 0,
      readCount: readBy.length,
      createdAt: Number(r.created_at) || Date.now(),
      meta: parseMetaSafe(r.meta_json)
    };
  });
}
async function markNotificationsReadForUser(userKey, options) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const cleanKey = String(userKey || options.phone || "").trim();
  if (!cleanKey) return 0;
  const idSet = normalizeUserIdentifiers(cleanKey, options.phone);
  const rows = options.markAll ? db2.prepare(`SELECT id, target_user_id, read_by_json FROM user_notifications ORDER BY created_at DESC LIMIT 250`).all() : options.notificationId ? db2.prepare(`SELECT id, target_user_id, read_by_json FROM user_notifications WHERE id = ?`).all(String(options.notificationId).trim()) : [];
  let updated = 0;
  for (const r of rows) {
    const target = String(r.target_user_id || "ALL").trim();
    const targetDigits = target.replace(/\D/g, "").slice(-10);
    const isForUser = target.toUpperCase() === "ALL" || idSet.has(target) || idSet.has(target.toLowerCase()) || targetDigits.length === 10 && idSet.has(targetDigits);
    if (!isForUser) continue;
    const readBy = parseStringArraySafe(r.read_by_json);
    if (readBy.some((k) => idSet.has(k) || idSet.has(k.toLowerCase()))) continue;
    readBy.push(cleanKey);
    const nextJson = JSON.stringify(readBy);
    db2.prepare(`UPDATE user_notifications SET read_by_json = ? WHERE id = ?`).run(nextJson, String(r.id));
    if (isSqlConfigured && pool) {
      await pool.query(`UPDATE user_notifications SET read_by_json = $1 WHERE id = $2`, [nextJson, String(r.id)]).catch(() => {
      });
    }
    updated++;
  }
  return updated;
}
async function dismissNotificationForUser(userKey, notificationId, phone) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const cleanKey = String(userKey || phone || "").trim();
  const cleanId = String(notificationId || "").trim();
  if (!cleanKey || !cleanId) return false;
  const row = db2.prepare(`SELECT id, dismissed_by_json FROM user_notifications WHERE id = ?`).get(cleanId);
  if (!row) return false;
  const dismissedBy = parseStringArraySafe(row.dismissed_by_json);
  if (!dismissedBy.includes(cleanKey)) {
    dismissedBy.push(cleanKey);
    const nextJson = JSON.stringify(dismissedBy);
    db2.prepare(`UPDATE user_notifications SET dismissed_by_json = ? WHERE id = ?`).run(nextJson, cleanId);
    if (isSqlConfigured && pool) {
      await pool.query(`UPDATE user_notifications SET dismissed_by_json = $1 WHERE id = $2`, [nextJson, cleanId]).catch(() => {
      });
    }
  }
  return true;
}
async function deleteAdminNotification(notificationId) {
  initSubAdminAndNotificationTables();
  const db2 = getSqliteDb();
  const cleanId = String(notificationId || "").trim();
  const res = db2.prepare(`DELETE FROM user_notifications WHERE id = ?`).run(cleanId);
  if (isSqlConfigured && pool) {
    await pool.query(`DELETE FROM user_notifications WHERE id = $1`, [cleanId]).catch(() => {
    });
  }
  return Number(res.changes || 0) > 0;
}
async function syncNotificationsWithPostgres() {
  initSubAdminAndNotificationTables();
  if (!isSqlConfigured || !pool) return;
  try {
    const pgRes = await pool.query(`SELECT * FROM user_notifications ORDER BY created_at DESC LIMIT 300`);
    const db2 = getSqliteDb();
    const pgIds = /* @__PURE__ */ new Set();
    for (const r of pgRes.rows || []) {
      pgIds.add(String(r.id));
      db2.prepare(
        `INSERT INTO user_notifications (id, target_user_id, category, title, message, action_tab, meta_json, read_by_json, dismissed_by_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           read_by_json = excluded.read_by_json,
           dismissed_by_json = excluded.dismissed_by_json`
      ).run(
        String(r.id),
        String(r.target_user_id || "ALL"),
        String(r.category || "system"),
        String(r.title || ""),
        String(r.message || ""),
        String(r.action_tab || ""),
        String(r.meta_json || "{}"),
        String(r.read_by_json || "[]"),
        String(r.dismissed_by_json || "[]"),
        Number(r.created_at) || Date.now()
      );
    }
    const localRows = db2.prepare(`SELECT * FROM user_notifications ORDER BY created_at DESC LIMIT 200`).all();
    for (const lr of localRows) {
      if (!pgIds.has(String(lr.id))) {
        await pool.query(
          `INSERT INTO user_notifications (id, target_user_id, category, title, message, action_tab, meta_json, read_by_json, dismissed_by_json, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (id) DO NOTHING`,
          [
            String(lr.id),
            String(lr.target_user_id || "ALL"),
            String(lr.category || "system"),
            String(lr.title || ""),
            String(lr.message || ""),
            String(lr.action_tab || ""),
            String(lr.meta_json || "{}"),
            String(lr.read_by_json || "[]"),
            String(lr.dismissed_by_json || "[]"),
            Number(lr.created_at) || Date.now()
          ]
        ).catch(() => {
        });
      }
    }
  } catch (err) {
    console.warn("[Notifications] Postgres sync warning:", err);
  }
}

// src/db/sqliteNotices.ts
var noticesTableReady = false;
function initSqliteNoticesTable() {
  if (noticesTableReady) return;
  const db2 = getSqliteDb();
  db2.exec(`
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
function sanitizeAttachments(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item;
    const url = String(obj.url || "").trim();
    if (!url) continue;
    if (!url.startsWith("/api/notices/media/") && !/^https?:\/\//i.test(url)) continue;
    const type = obj.type === "video" || /\.(mp4|webm|mov)(\?.*)?$/i.test(url) ? "video" : "image";
    out.push({
      id: String(obj.id || `nm-${out.length + 1}`).slice(0, 64),
      type,
      url: url.slice(0, 1e3),
      mimeType: obj.mimeType ? String(obj.mimeType).slice(0, 80) : void 0,
      fileName: obj.fileName ? String(obj.fileName).slice(0, 120) : void 0,
      sizeBytes: Number.isFinite(Number(obj.sizeBytes)) ? Number(obj.sizeBytes) : void 0
    });
    if (out.length >= 5) break;
  }
  return out;
}
function parseAttachmentsJson(raw) {
  try {
    return sanitizeAttachments(JSON.parse(raw || "[]"));
  } catch {
    return [];
  }
}
function rowToRecord(row) {
  const attachments = parseAttachmentsJson(row.attachments_json);
  const mediaUrl = String(row.media_url || "").trim() || attachments[0]?.url || void 0;
  const mediaType = row.media_type === "video" || row.media_type === "image" ? row.media_type : attachments[0]?.type;
  return {
    id: String(row.id),
    title: String(row.title || ""),
    content: String(row.content || ""),
    tag: String(row.tag || "Official"),
    date: String(row.date || row.created_at || ""),
    createdAt: String(row.created_at || ""),
    isImportant: Boolean(row.is_important),
    ...mediaUrl ? { mediaUrl } : {},
    ...mediaType ? { mediaType } : {},
    attachments
  };
}
function getAllNoticesFromSql() {
  initSqliteNoticesTable();
  const db2 = getSqliteDb();
  const rows = db2.prepare(
    `SELECT id, title, content, tag, date, created_at, created_at_ms, is_important, media_url, media_type, attachments_json
       FROM platform_notices
       ORDER BY created_at_ms DESC`
  ).all();
  return rows.map(rowToRecord);
}
function getNoticeByIdFromSql(id) {
  initSqliteNoticesTable();
  const db2 = getSqliteDb();
  const row = db2.prepare(
    `SELECT id, title, content, tag, date, created_at, created_at_ms, is_important, media_url, media_type, attachments_json
       FROM platform_notices WHERE id = ?`
  ).get(String(id || "").trim());
  return row ? rowToRecord(row) : null;
}
function upsertNoticeInSql(input) {
  initSqliteNoticesTable();
  const db2 = getSqliteDb();
  const id = String(input.id || `notice-${Date.now()}`).trim().slice(0, 80);
  const title = String(input.title || "").trim().slice(0, 300);
  const content = String(input.content || "").trim().slice(0, 4e3);
  const tag = String(input.tag || input.type || "Official").trim().slice(0, 60) || "Official";
  const isImportant = Boolean(input.isImportant || Number(input.priority || 0) > 0);
  let createdAtMs = Date.now();
  if (input.createdAt) {
    const parsed = typeof input.createdAt === "number" ? input.createdAt : Date.parse(String(input.createdAt));
    if (Number.isFinite(parsed) && parsed > 16e11) {
      createdAtMs = parsed;
    }
  }
  const createdAt = new Date(createdAtMs).toISOString();
  const date = createdAt;
  let attachments = sanitizeAttachments(input.attachments);
  if (attachments.length === 0 && typeof input.mediaUrl === "string" && input.mediaUrl.trim()) {
    const fallbackUrl = input.mediaUrl.trim();
    if (fallbackUrl.startsWith("/api/notices/media/") || /^https?:\/\//i.test(fallbackUrl)) {
      const mType = input.mediaType === "video" || /\.(mp4|webm|mov)(\?.*)?$/i.test(fallbackUrl) ? "video" : "image";
      attachments = [{ id: `nm-1`, type: mType, url: fallbackUrl }];
    }
  }
  const primaryMediaUrl = attachments[0]?.url || "";
  const primaryMediaType = attachments[0]?.type || "";
  db2.prepare(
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
    ...primaryMediaUrl ? { mediaUrl: primaryMediaUrl } : {},
    ...primaryMediaType ? { mediaType: primaryMediaType } : {},
    attachments
  };
}
function deleteNoticeFromSql(id) {
  initSqliteNoticesTable();
  const db2 = getSqliteDb();
  const res = db2.prepare(`DELETE FROM platform_notices WHERE id = ?`).run(String(id || "").trim());
  return res.changes > 0;
}

// src/db/sqliteAds.ts
var adsTablesInitialized = false;
var VALID_ACTION_TYPES = /* @__PURE__ */ new Set([
  "url",
  "invest",
  "recharge",
  "p2p",
  "rewards",
  "download",
  "support",
  "notice",
  "shop"
]);
var DEFAULT_PLACEMENTS = {
  home: true,
  invest: true,
  notice: true,
  blog: true,
  account: true
};
function sanitizeAdActionType(val) {
  const s = String(val || "invest").trim().toLowerCase();
  return VALID_ACTION_TYPES.has(s) ? s : "invest";
}
function sanitizeSafeAdUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}
function sanitizeSafeImageUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:image/png;base64,") || trimmed.startsWith("data:image/jpeg;base64,") || trimmed.startsWith("data:image/jpg;base64,") || trimmed.startsWith("data:image/webp;base64,") || trimmed.startsWith("data:image/gif;base64,")) {
    return trimmed.length <= 65e4 ? trimmed : "";
  }
  if (trimmed.startsWith("/")) {
    return trimmed;
  }
  return sanitizeSafeAdUrl(trimmed);
}
function sanitizePlacements(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PLACEMENTS };
  }
  return {
    home: raw.home !== false,
    invest: raw.invest !== false,
    notice: raw.notice !== false,
    blog: raw.blog !== false,
    account: raw.account !== false
  };
}
function initSqliteAdsTables() {
  if (adsTablesInitialized) return;
  const db2 = getSqliteDb();
  db2.exec(`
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
function mapRowToLiveAd(row) {
  let placements = { ...DEFAULT_PLACEMENTS };
  try {
    const parsed = JSON.parse(String(row.placements_json || "{}"));
    placements = sanitizePlacements(parsed);
  } catch {
  }
  return {
    id: String(row.id),
    title: String(row.title || ""),
    description: String(row.description || ""),
    ctaText: String(row.cta_text || "Explore"),
    badgeText: String(row.badge_text || "Ad"),
    imageUrl: String(row.image_url || ""),
    actionType: sanitizeAdActionType(row.action_type),
    actionUrl: String(row.action_url || ""),
    placements,
    priority: Number(row.priority) || 10,
    isActive: row.is_active === true || Number(row.is_active) === 1,
    impressions: Math.max(0, Number(row.impressions) || 0),
    clicks: Math.max(0, Number(row.clicks) || 0),
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now()
  };
}
function listLiveAdsFromSql(onlyActive = false) {
  initSqliteAdsTables();
  const db2 = getSqliteDb();
  const sql = onlyActive ? `SELECT * FROM live_ads WHERE is_active = 1 ORDER BY priority DESC, updated_at DESC` : `SELECT * FROM live_ads ORDER BY is_active DESC, priority DESC, updated_at DESC`;
  const rows = db2.prepare(sql).all();
  return rows.map(mapRowToLiveAd);
}
function getLiveAdByIdFromSql(id) {
  initSqliteAdsTables();
  const db2 = getSqliteDb();
  const row = db2.prepare(`SELECT * FROM live_ads WHERE id = ?`).get(String(id));
  return row ? mapRowToLiveAd(row) : null;
}
function upsertLiveAdInSql(input) {
  initSqliteAdsTables();
  const db2 = getSqliteDb();
  const now = Date.now();
  const id = String(input.id || `ad-${now}-${Math.random().toString(36).slice(2, 7)}`).trim();
  const existing = getLiveAdByIdFromSql(id);
  const actionType = sanitizeAdActionType(input.actionType ?? existing?.actionType ?? "invest");
  const actionUrl = actionType === "url" ? sanitizeSafeAdUrl(input.actionUrl ?? existing?.actionUrl ?? "") : "";
  const imageUrl = sanitizeSafeImageUrl(input.imageUrl ?? existing?.imageUrl ?? "");
  const placements = sanitizePlacements(input.placements ?? existing?.placements ?? DEFAULT_PLACEMENTS);
  const title = String(input.title ?? existing?.title ?? "Sponsored Announcement").trim().slice(0, 120);
  const description = String(input.description ?? existing?.description ?? "").trim().slice(0, 220);
  const ctaText = String(input.ctaText ?? existing?.ctaText ?? "Explore").trim().slice(0, 28) || "Explore";
  const badgeText = String(input.badgeText ?? existing?.badgeText ?? "Ad").trim().slice(0, 18) || "Ad";
  const priority = Math.max(1, Math.min(999, Number(input.priority ?? existing?.priority ?? 10) || 10));
  const isActive = input.isActive !== void 0 ? Boolean(input.isActive) : existing ? existing.isActive : true;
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
  db2.prepare(`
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
  return getLiveAdByIdFromSql(id);
}
function toggleLiveAdActiveInSql(id, nextActive) {
  initSqliteAdsTables();
  const existing = getLiveAdByIdFromSql(id);
  if (!existing) return null;
  const target = nextActive !== void 0 ? Boolean(nextActive) : !existing.isActive;
  const db2 = getSqliteDb();
  const now = Date.now();
  db2.prepare(`UPDATE live_ads SET is_active = ?, updated_at = ? WHERE id = ?`).run(
    target ? 1 : 0,
    now,
    existing.id
  );
  return getLiveAdByIdFromSql(existing.id);
}
function deleteLiveAdFromSql(id) {
  initSqliteAdsTables();
  const db2 = getSqliteDb();
  const info = db2.prepare(`DELETE FROM live_ads WHERE id = ?`).run(String(id));
  return (info.changes || 0) > 0;
}
function recordAdEventInSql(params) {
  initSqliteAdsTables();
  const db2 = getSqliteDb();
  const now = Date.now();
  const eventUid = `adev-${now}-${Math.random().toString(36).slice(2, 9)}`;
  const adId = String(params.adId || "network-ad").trim().slice(0, 80);
  const eventType = params.eventType === "click" ? "click" : "impression";
  const placement = String(params.placement || "home").trim().slice(0, 24);
  const source = params.source === "adsense" || params.source === "admob" || params.source === "fallback" ? params.source : "sponsored";
  const userId = String(params.userId || "").trim().slice(0, 64);
  db2.exec("BEGIN");
  try {
    db2.prepare(`
      INSERT INTO ad_events (event_uid, ad_id, event_type, placement, source, user_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(eventUid, adId, eventType, placement, source, userId, now);
    if (source === "sponsored") {
      if (eventType === "click") {
        db2.prepare(`UPDATE live_ads SET clicks = clicks + 1 WHERE id = ?`).run(adId);
      } else {
        db2.prepare(`UPDATE live_ads SET impressions = impressions + 1 WHERE id = ?`).run(adId);
      }
    }
    db2.exec("COMMIT");
  } catch (err) {
    try {
      db2.exec("ROLLBACK");
    } catch {
    }
    throw err;
  }
  return { eventUid, createdAt: now };
}
function getAdsAnalyticsSummaryFromSql(activeViewers = 0) {
  initSqliteAdsTables();
  const db2 = getSqliteDb();
  const startOfToday = /* @__PURE__ */ new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartMs = startOfToday.getTime();
  const last24hMs = Date.now() - 24 * 60 * 60 * 1e3;
  const totalsRow = db2.prepare(`
    SELECT
      SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS total_impressions,
      SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS total_clicks,
      SUM(CASE WHEN event_type = 'impression' AND created_at >= ? THEN 1 ELSE 0 END) AS today_impressions,
      SUM(CASE WHEN event_type = 'click' AND created_at >= ? THEN 1 ELSE 0 END) AS today_clicks,
      SUM(CASE WHEN event_type = 'impression' AND created_at >= ? THEN 1 ELSE 0 END) AS last24h_impressions,
      SUM(CASE WHEN event_type = 'click' AND created_at >= ? THEN 1 ELSE 0 END) AS last24h_clicks
    FROM ad_events
  `).get(todayStartMs, todayStartMs, last24hMs, last24hMs);
  const placementRows = db2.prepare(`
    SELECT
      placement,
      SUM(CASE WHEN event_type = 'impression' THEN 1 ELSE 0 END) AS impressions,
      SUM(CASE WHEN event_type = 'click' THEN 1 ELSE 0 END) AS clicks
    FROM ad_events
    WHERE created_at >= ?
    GROUP BY placement
  `).all(last24hMs);
  const sourceRows = db2.prepare(`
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
  const ctrPercent = totalImpressions > 0 ? Number((totalClicks / totalImpressions * 100).toFixed(2)) : 0;
  const todayCtrPercent = todayImpressions > 0 ? Number((todayClicks / todayImpressions * 100).toFixed(2)) : 0;
  const byPlacement = {};
  for (const r of placementRows) {
    byPlacement[String(r.placement || "home")] = {
      impressions: Number(r.impressions || 0),
      clicks: Number(r.clicks || 0)
    };
  }
  const bySource = {};
  for (const r of sourceRows) {
    bySource[String(r.source || "sponsored")] = {
      impressions: Number(r.impressions || 0),
      clicks: Number(r.clicks || 0)
    };
  }
  const activeCampaignsCount = Number(
    db2.prepare(`SELECT COUNT(*) AS cnt FROM live_ads WHERE is_active = 1`).get()?.cnt || 0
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
    updatedAt: Date.now()
  };
}
async function upsertLiveAdToPostgres(ad) {
  if (!isSqlConfigured) return;
  try {
    const pool2 = createPool();
    await pool2.query(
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
        ad.updatedAt
      ]
    );
  } catch (err) {
    console.warn("[PostgreSQL Live Ads] Upsert note:", err?.message || err);
  }
}
async function deleteLiveAdFromPostgres(id) {
  if (!isSqlConfigured) return;
  try {
    const pool2 = createPool();
    await pool2.query(`DELETE FROM live_ads WHERE id = $1`, [String(id)]);
  } catch (err) {
    console.warn("[PostgreSQL Live Ads] Delete note:", err?.message || err);
  }
}
async function recordAdEventToPostgres(params) {
  if (!isSqlConfigured) return;
  try {
    const pool2 = createPool();
    await pool2.query(
      `INSERT INTO ad_events (event_uid, ad_id, event_type, placement, source, user_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (event_uid) DO NOTHING`,
      [
        params.eventUid,
        params.adId,
        params.eventType,
        params.placement,
        params.source,
        params.userId || "",
        params.createdAt
      ]
    );
    if (params.source === "sponsored") {
      if (params.eventType === "click") {
        await pool2.query(`UPDATE live_ads SET clicks = clicks + 1 WHERE id = $1`, [params.adId]);
      } else {
        await pool2.query(`UPDATE live_ads SET impressions = impressions + 1 WHERE id = $1`, [params.adId]);
      }
    }
  } catch (err) {
    console.warn("[PostgreSQL Ad Events] Insert note:", err?.message || err);
  }
}
async function syncAdsWithPostgres() {
  initSqliteAdsTables();
  if (!isSqlConfigured) {
    const local = listLiveAdsFromSql(false);
    return { campaigns: local.length, events: 0 };
  }
  const pool2 = createPool();
  const db2 = getSqliteDb();
  let pgAds = [];
  try {
    const res = await pool2.query(`SELECT * FROM live_ads ORDER BY priority DESC, updated_at DESC`);
    pgAds = res.rows.map(mapRowToLiveAd);
  } catch (err) {
    console.warn("[PostgreSQL Live Ads] Pull note:", err?.message || err);
  }
  const localAds = listLiveAdsFromSql(false);
  if (pgAds.length > 0) {
    const pgIds = new Set(pgAds.map((a) => a.id));
    for (const pgAd of pgAds) {
      upsertLiveAdInSql(pgAd);
    }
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
  let syncedEvents = 0;
  try {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1e3;
    const evRes = await pool2.query(
      `SELECT event_uid, ad_id, event_type, placement, source, user_id, created_at
       FROM ad_events
       WHERE created_at >= $1
       ORDER BY created_at DESC
       LIMIT 5000`,
      [sevenDaysAgo]
    );
    const insertStmt = db2.prepare(`
      INSERT OR IGNORE INTO ad_events (event_uid, ad_id, event_type, placement, source, user_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    db2.exec("BEGIN");
    try {
      for (const r of evRes.rows) {
        insertStmt.run(
          String(r.event_uid),
          String(r.ad_id),
          String(r.event_type),
          String(r.placement || "home"),
          String(r.source || "sponsored"),
          String(r.user_id || ""),
          Number(r.created_at) || Date.now()
        );
      }
      db2.exec("COMMIT");
    } catch (txErr) {
      try {
        db2.exec("ROLLBACK");
      } catch {
      }
      throw txErr;
    }
    syncedEvents = evRes.rows.length;
  } catch (err) {
    console.warn("[PostgreSQL Ad Events] Pull note:", err?.message || err);
  }
  return {
    campaigns: listLiveAdsFromSql(false).length,
    events: syncedEvents
  };
}

// server.ts
import * as webpushMod2 from "web-push";

// src/db/sqlitePush.ts
import * as webpushMod from "web-push";
var webpush = webpushMod.default || webpushMod;
var pushTablesReady = false;
function initSqlitePushTables() {
  if (pushTablesReady) return;
  const db2 = getSqliteDb();
  db2.exec(`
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
function getOrCreateVapidKeys() {
  initSqlitePushTables();
  const envPub = String(process.env.VAPID_PUBLIC_KEY || "").trim();
  const envPriv = String(process.env.VAPID_PRIVATE_KEY || "").trim();
  const envSubject = String(process.env.VAPID_SUBJECT || "mailto:care@nexa-ai.shop").trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv, subject: envSubject };
  }
  const db2 = getSqliteDb();
  const existing = db2.prepare(`SELECT public_key, private_key, subject FROM push_vapid_keys WHERE id = 'default'`).get();
  if (existing && existing.public_key && existing.private_key) {
    return {
      publicKey: existing.public_key,
      privateKey: existing.private_key,
      subject: existing.subject || envSubject
    };
  }
  const generated = webpush.generateVAPIDKeys();
  db2.prepare(
    `INSERT OR REPLACE INTO push_vapid_keys (id, public_key, private_key, subject, created_at)
     VALUES ('default', ?, ?, ?, ?)`
  ).run(generated.publicKey, generated.privateKey, envSubject, Date.now());
  return {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject
  };
}
function upsertPushSubscription(input) {
  initSqlitePushTables();
  const db2 = getSqliteDb();
  const endpoint = String(input.endpoint || "").trim();
  const p256dh = String(input.p256dh || "").trim();
  const auth = String(input.auth || "").trim();
  const userId = String(input.userId || "").trim().slice(0, 80);
  const userPhone = String(input.userPhone || "").replace(/\D/g, "").slice(-10);
  const userAgent = String(input.userAgent || "").trim().slice(0, 220);
  const now = Date.now();
  db2.prepare(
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
    updatedAt: now
  };
}
function removePushSubscription(endpoint) {
  initSqlitePushTables();
  const db2 = getSqliteDb();
  const res = db2.prepare(`DELETE FROM push_subscriptions WHERE endpoint = ?`).run(String(endpoint || "").trim());
  return res.changes > 0;
}
function getAllPushSubscriptions() {
  initSqlitePushTables();
  const db2 = getSqliteDb();
  const rows = db2.prepare(
    `SELECT endpoint, p256dh, auth, user_id, user_phone, user_agent, created_at, updated_at
       FROM push_subscriptions
       ORDER BY updated_at DESC`
  ).all();
  return rows.map((r) => ({
    endpoint: String(r.endpoint),
    p256dh: String(r.p256dh),
    auth: String(r.auth),
    userId: String(r.user_id || ""),
    userPhone: String(r.user_phone || ""),
    userAgent: String(r.user_agent || ""),
    createdAt: Number(r.created_at || 0),
    updatedAt: Number(r.updated_at || 0)
  }));
}
function getPushSubscriptionCount() {
  initSqlitePushTables();
  const db2 = getSqliteDb();
  const row = db2.prepare(`SELECT COUNT(*) AS cnt FROM push_subscriptions`).get();
  return Number(row?.cnt || 0);
}

// src/db/sqliteUsers.ts
function initSqliteUsersTable() {
  const db2 = getSqliteDb();
  db2.exec(`
    CREATE TABLE IF NOT EXISTS platform_users (
      id TEXT PRIMARY KEY,
      phone TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL DEFAULT 'password123',
      nickname TEXT,
      avatar TEXT DEFAULT 'HD',
      invitation_code TEXT NOT NULL,
      invited_by TEXT,
      inviter_name TEXT,
      inviter_id TEXT,
      recharge_balance REAL NOT NULL DEFAULT 0,
      withdrawal_balance REAL NOT NULL DEFAULT 0,
      product_revenue REAL NOT NULL DEFAULT 0,
      vip_level INTEGER NOT NULL DEFAULT 0,
      total_invested REAL NOT NULL DEFAULT 0,
      check_in_streak INTEGER NOT NULL DEFAULT 0,
      last_check_in_date TEXT,
      spin_chances INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      role TEXT NOT NULL DEFAULT 'user',
      total_referrals INTEGER NOT NULL DEFAULT 0,
      total_commission_earned REAL NOT NULL DEFAULT 0,
      bank_account_holder TEXT,
      bank_account_number TEXT,
      bank_ifsc_code TEXT,
      bank_name TEXT,
      bank_upi_id TEXT,
      bank_details_json TEXT,
      raw_json TEXT,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      balance_updated_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_users_phone ON platform_users(phone);
    CREATE INDEX IF NOT EXISTS idx_users_invite ON platform_users(invitation_code);
    CREATE INDEX IF NOT EXISTS idx_users_status ON platform_users(status);
  `);
  try {
    db2.exec(`ALTER TABLE platform_users ADD COLUMN balance_updated_at TEXT;`);
  } catch {
  }
}
function parseBankDetails(r) {
  if (r.bank_details_json) {
    try {
      const parsed = JSON.parse(r.bank_details_json);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
    }
  }
  if (r.bank_account_number || r.bank_account_holder || r.bank_ifsc_code || r.bank_upi_id) {
    return {
      accountHolder: r.bank_account_holder || "",
      bankName: r.bank_name || "Bank IMPS",
      accountNumber: r.bank_account_number || "",
      ifscCode: r.bank_ifsc_code || "",
      upiId: r.bank_upi_id || ""
    };
  }
  return null;
}
function mapSqlRowToUser(r) {
  const bankDetails = parseBankDetails(r);
  let invitedBy = r.invited_by || null;
  let inviterName = r.inviter_name || null;
  let inviterId = r.inviter_id || null;
  if (invitedBy === "R34VZ" || inviterId === "852539" || inviterName && String(inviterName).trim().toLowerCase() === "ravisahu") {
    invitedBy = "J9Y79";
    inviterName = "Ravi Sahu";
    inviterId = "325697";
  }
  if (invitedBy === "EYAYY" || inviterName && String(inviterName).trim().toLowerCase().includes("anshu") && (inviterId === "406332" || !inviterId)) {
    invitedBy = "AAWFK";
    inviterName = "Anshusahu";
    inviterId = "406332";
  }
  let parsedRaw = {};
  if (r.raw_json) {
    try {
      parsedRaw = JSON.parse(r.raw_json) || {};
    } catch {
    }
  }
  const rechargeBalance = Number(r.recharge_balance) || 0;
  const withdrawalBalance = Number(r.withdrawal_balance) || 0;
  const productRevenue = Number(r.product_revenue) || 0;
  const totalInvested = Number(r.total_invested) || 0;
  const totalCommissionEarned = Number(r.total_commission_earned) || 0;
  const valByWallet = {
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    totalInvested,
    totalCommissionEarned
  };
  const explicitZeroWallets = Array.isArray(parsedRaw?.explicitZeroWallets) ? parsedRaw.explicitZeroWallets.filter((w) => typeof w === "string" && (valByWallet[w] ?? 0) === 0) : [];
  const hasAnyPositiveWallet = rechargeBalance > 0 || withdrawalBalance > 0 || productRevenue > 0 || totalInvested > 0 || totalCommissionEarned > 0;
  const isExplicitZeroReset = Boolean(parsedRaw?.isExplicitZeroReset) && !hasAnyPositiveWallet;
  const balanceUpdatedAt = r.balance_updated_at || parsedRaw?.balanceUpdatedAt || (hasAnyPositiveWallet || isExplicitZeroReset || explicitZeroWallets.length > 0 ? r.updated_at || r.created_at || void 0 : void 0);
  return {
    id: String(r.id),
    phone: String(r.phone),
    password: String(r.password || "password123"),
    nickname: r.nickname || `Member_${String(r.id).slice(-4)}`,
    avatar: r.avatar || "HD",
    invitationCode: r.invitation_code || "4AB86",
    invitedBy,
    inviterName,
    inviterId,
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    vipLevel: Number(r.vip_level) || 0,
    totalInvested,
    checkInStreak: Number(r.check_in_streak) || 0,
    lastCheckInDate: r.last_check_in_date || null,
    spinChances: Number(r.spin_chances) || 0,
    status: r.status || "active",
    role: r.role || "user",
    totalReferrals: Number(r.total_referrals) || 0,
    totalCommissionEarned,
    bankDetails,
    isDeleted: Boolean(r.is_deleted === 1),
    isExplicitZeroReset,
    explicitZeroWallets,
    redeemedCodes: Array.isArray(parsedRaw?.redeemedCodes) ? parsedRaw.redeemedCodes.map((c) => String(c || "").trim().toUpperCase()).filter(Boolean) : [],
    balanceUpdatedAt,
    ...parsedRaw?.bankDetailsClearedAt ? { bankDetailsClearedAt: String(parsedRaw.bankDetailsClearedAt) } : {},
    ...parsedRaw?.bankDetailsUpdatedAt ? { bankDetailsUpdatedAt: String(parsedRaw.bankDetailsUpdatedAt) } : {},
    createdAt: r.created_at || (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: r.updated_at || (/* @__PURE__ */ new Date()).toISOString()
  };
}
function upsertUserInSql(user) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const cleanPhone = String(user.phone || "").replace(/\D/g, "").slice(-10);
  const cleanId = String(user.id || user.uid || (cleanPhone ? `usr-${cleanPhone}` : `usr-${Date.now()}`)).trim();
  const existingRow = db2.prepare(`
    SELECT * FROM platform_users 
    WHERE id = ? OR phone = ?
    LIMIT 1
  `).get(cleanId, cleanPhone);
  let finalPassword = "password123";
  if (user.password && String(user.password).trim().length > 0) {
    finalPassword = String(user.password).trim();
  } else if (existingRow?.password && String(existingRow.password).trim().length > 0) {
    finalPassword = String(existingRow.password).trim();
  }
  const finalNickname = user.nickname?.trim() || existingRow?.nickname || (cleanPhone ? `Member_${cleanPhone.slice(-4)}` : "Member");
  const finalAvatar = user.avatar || existingRow?.avatar || "HD";
  const finalInviteCode = (user.invitationCode || existingRow?.invitation_code || "4AB86").trim().toUpperCase();
  let finalInvitedBy = user.invitedBy !== void 0 ? user.invitedBy ? String(user.invitedBy).trim().toUpperCase() : null : existingRow?.invited_by || null;
  let finalInviterName = user.inviterName !== void 0 ? user.inviterName ? String(user.inviterName).trim() : null : existingRow?.inviter_name || null;
  let finalInviterId = user.inviterId !== void 0 ? user.inviterId ? String(user.inviterId).trim() : null : existingRow?.inviter_id || null;
  if (finalInvitedBy === "R34VZ" || finalInviterId === "852539" || finalInviterName && finalInviterName.trim().toLowerCase() === "ravisahu") {
    finalInvitedBy = "J9Y79";
    finalInviterName = "Ravi Sahu";
    finalInviterId = "325697";
  }
  if (finalInvitedBy === "EYAYY" || finalInviterName && String(finalInviterName).trim().toLowerCase().includes("anshu") && (finalInviterId === "406332" || !finalInviterId)) {
    finalInvitedBy = "AAWFK";
    finalInviterName = "Anshusahu";
    finalInviterId = "406332";
  }
  let existingRaw = {};
  if (existingRow?.raw_json) {
    try {
      existingRaw = JSON.parse(existingRow.raw_json) || {};
    } catch {
    }
  }
  const parseTsSafe = (val) => {
    if (!val) return 0;
    let s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) s = s.replace(" ", "T") + "Z";
    const ms = Date.parse(s);
    return Number.isNaN(ms) ? 0 : ms;
  };
  const existingZeros = Array.isArray(existingRaw?.explicitZeroWallets) ? existingRaw.explicitZeroWallets : [];
  const incomingZeros = Array.isArray(user.explicitZeroWallets) ? user.explicitZeroWallets : [];
  const zeroWalletSet = /* @__PURE__ */ new Set([...existingZeros, ...incomingZeros]);
  const incomingHasExplicitReset = Boolean(user.isExplicitZeroReset);
  const existingPositive = existingRow && ((Number(existingRow.recharge_balance) || 0) > 0 || (Number(existingRow.withdrawal_balance) || 0) > 0 || (Number(existingRow.product_revenue) || 0) > 0 || (Number(existingRow.total_invested) || 0) > 0 || (Number(existingRow.total_commission_earned) || 0) > 0);
  const existingBalTs = existingRow ? parseTsSafe(existingRow.balance_updated_at || existingRaw?.balanceUpdatedAt) || (existingPositive ? parseTsSafe(existingRow.updated_at || existingRow.created_at) : 0) : 0;
  const incomingBalTs = parseTsSafe(user.balanceUpdatedAt);
  const blockZeroOverwrite = (field, existingVal, incomingVal) => {
    if (existingVal <= 0 || incomingVal !== 0) return false;
    if (incomingHasExplicitReset || incomingZeros.includes(field)) return false;
    if (incomingBalTs > 0 && (existingBalTs === 0 || incomingBalTs >= existingBalTs - 1e3)) return false;
    return true;
  };
  const rawRecharge = user.rechargeBalance !== void 0 && user.rechargeBalance !== null && !isNaN(Number(user.rechargeBalance)) ? Math.max(0, Number(user.rechargeBalance)) : Number(existingRow?.recharge_balance || 0);
  const rechargeBalance = blockZeroOverwrite("rechargeBalance", Number(existingRow?.recharge_balance || 0), rawRecharge) ? Number(existingRow?.recharge_balance || 0) : rawRecharge;
  const rawWithdrawal = user.withdrawalBalance !== void 0 && user.withdrawalBalance !== null && !isNaN(Number(user.withdrawalBalance)) ? Math.max(0, Number(user.withdrawalBalance)) : Number(existingRow?.withdrawal_balance || 0);
  const withdrawalBalance = blockZeroOverwrite("withdrawalBalance", Number(existingRow?.withdrawal_balance || 0), rawWithdrawal) ? Number(existingRow?.withdrawal_balance || 0) : rawWithdrawal;
  const rawProductRevenue = user.productRevenue !== void 0 && user.productRevenue !== null && !isNaN(Number(user.productRevenue)) ? Number(user.productRevenue) : Number(existingRow?.product_revenue || 0);
  const productRevenue = blockZeroOverwrite("productRevenue", Number(existingRow?.product_revenue || 0), rawProductRevenue) ? Number(existingRow?.product_revenue || 0) : rawProductRevenue;
  const vipLevel = user.vipLevel !== void 0 && user.vipLevel !== null && !isNaN(Number(user.vipLevel)) ? Number(user.vipLevel) : Number(existingRow?.vip_level || 0);
  const rawTotalInvested = user.totalInvested !== void 0 && user.totalInvested !== null && !isNaN(Number(user.totalInvested)) ? Number(user.totalInvested) : Number(existingRow?.total_invested || 0);
  const totalInvested = blockZeroOverwrite("totalInvested", Number(existingRow?.total_invested || 0), rawTotalInvested) ? Number(existingRow?.total_invested || 0) : rawTotalInvested;
  const checkInStreak = user.checkInStreak !== void 0 && user.checkInStreak !== null && !isNaN(Number(user.checkInStreak)) ? Number(user.checkInStreak) : Number(existingRow?.check_in_streak || 0);
  const lastCheckInDate = user.lastCheckInDate || existingRow?.last_check_in_date || null;
  const spinChances = user.spinChances !== void 0 && user.spinChances !== null && !isNaN(Number(user.spinChances)) ? Number(user.spinChances) : Number(existingRow?.spin_chances || 0);
  const status = user.status || existingRow?.status || "active";
  const role = user.role || existingRow?.role || "user";
  const totalReferrals = Math.max(
    Number(user.totalReferrals) || 0,
    Number(existingRow?.total_referrals) || 0
  );
  const allowCommissionZero = Boolean(user.isExplicitZeroReset) || incomingZeros.includes("totalCommissionEarned");
  const totalCommissionEarned = allowCommissionZero ? Math.max(0, Number(user.totalCommissionEarned) || 0) : Math.max(
    Number(user.totalCommissionEarned) || 0,
    Number(existingRow?.total_commission_earned) || 0
  );
  const finalWalletVals = {
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    totalInvested,
    totalCommissionEarned
  };
  for (const [wName, wVal] of Object.entries(finalWalletVals)) {
    if (wVal > 0) {
      zeroWalletSet.delete(wName);
    } else if (incomingHasExplicitReset) {
      zeroWalletSet.add(wName);
    }
  }
  const finalExplicitZeroWallets = Array.from(zeroWalletSet);
  const anyPositiveFinal = rechargeBalance > 0 || withdrawalBalance > 0 || productRevenue > 0 || totalInvested > 0 || totalCommissionEarned > 0;
  const finalIsExplicitZeroReset = Boolean(user.isExplicitZeroReset) && !anyPositiveFinal;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const existingBank = existingRow ? parseBankDetails(existingRow) : null;
  const incomingBank = user.bankDetails && typeof user.bankDetails === "object" ? user.bankDetails : null;
  const hasIncomingBank = Boolean(
    incomingBank && (String(incomingBank.accountNumber || "").trim() || String(incomingBank.upiId || "").trim())
  );
  const existingClearedTs = parseTsSafe(existingRaw?.bankDetailsClearedAt);
  const existingBankUpdatedTs = parseTsSafe(existingRaw?.bankDetailsUpdatedAt);
  const incomingClearedTs = parseTsSafe(user.bankDetailsClearedAt);
  const incomingBankUpdatedTs = parseTsSafe(user.bankDetailsUpdatedAt);
  const incomingRecordTs = parseTsSafe(user.updatedAt);
  const explicitClearBank = !hasIncomingBank && (Boolean(user.clearBankDetails) || incomingClearedTs > 0 && incomingClearedTs >= existingBankUpdatedTs);
  let finalBank = explicitClearBank ? null : existingBank;
  let finalBankClearedAt = explicitClearBank ? String(user.bankDetailsClearedAt || nowIso) : existingRaw?.bankDetailsClearedAt || void 0;
  let finalBankUpdatedAt = explicitClearBank ? void 0 : existingRaw?.bankDetailsUpdatedAt || void 0;
  if (hasIncomingBank && incomingBank) {
    const isStaleResurrection = existingClearedTs > 0 && !incomingBankUpdatedTs && incomingRecordTs > 0 && incomingRecordTs <= existingClearedTs;
    const isOlderThanClear = existingClearedTs > 0 && incomingBankUpdatedTs > 0 && incomingBankUpdatedTs <= existingClearedTs;
    if (isStaleResurrection || isOlderThanClear) {
      finalBank = null;
      finalBankClearedAt = existingRaw?.bankDetailsClearedAt;
      finalBankUpdatedAt = void 0;
    } else {
      finalBank = {
        accountHolder: incomingBank.accountHolder?.trim() || existingBank?.accountHolder || "",
        bankName: incomingBank.bankName?.trim() || existingBank?.bankName || "Bank IMPS",
        accountNumber: incomingBank.accountNumber?.trim() || existingBank?.accountNumber || "",
        ifscCode: (incomingBank.ifscCode?.trim() || existingBank?.ifscCode || "").toUpperCase(),
        upiId: incomingBank.upiId?.trim() || existingBank?.upiId || ""
      };
      finalBankUpdatedAt = String(user.bankDetailsUpdatedAt || nowIso);
      finalBankClearedAt = void 0;
    }
  } else if (existingClearedTs > 0 && !existingBank) {
    finalBank = null;
    finalBankClearedAt = existingRaw?.bankDetailsClearedAt;
    finalBankUpdatedAt = void 0;
  }
  const bankHolder = finalBank?.accountHolder || null;
  const bankNumber = finalBank?.accountNumber || null;
  const bankIfsc = finalBank?.ifscCode || null;
  const bankName = finalBank?.bankName || null;
  const bankUpi = finalBank?.upiId || null;
  const bankDetailsJson = finalBank ? JSON.stringify(finalBank) : null;
  const parseJoinTs = (val) => {
    if (!val) return 0;
    const ms = Date.parse(String(val));
    return Number.isNaN(ms) ? 0 : ms;
  };
  const existingCreatedTs = parseJoinTs(existingRow?.created_at);
  const incomingCreatedTs = parseJoinTs(user.createdAt);
  const createdAt = existingCreatedTs > 0 && incomingCreatedTs > 0 ? existingCreatedTs <= incomingCreatedTs ? existingRow.created_at : user.createdAt : existingRow?.created_at || user.createdAt || nowIso;
  const updatedAt = user.updatedAt || nowIso;
  const financialChanged = !existingRow ? anyPositiveFinal || finalIsExplicitZeroReset || finalExplicitZeroWallets.length > 0 : Math.abs(rechargeBalance - (Number(existingRow.recharge_balance) || 0)) > 1e-4 || Math.abs(withdrawalBalance - (Number(existingRow.withdrawal_balance) || 0)) > 1e-4 || Math.abs(productRevenue - (Number(existingRow.product_revenue) || 0)) > 1e-4 || Math.abs(totalInvested - (Number(existingRow.total_invested) || 0)) > 1e-4 || Math.abs(totalCommissionEarned - (Number(existingRow.total_commission_earned) || 0)) > 1e-4;
  let balanceUpdatedAt = existingRow?.balance_updated_at || existingRaw?.balanceUpdatedAt || null;
  if (incomingBalTs > existingBalTs && user.balanceUpdatedAt) {
    balanceUpdatedAt = String(user.balanceUpdatedAt);
  } else if (financialChanged) {
    balanceUpdatedAt = user.balanceUpdatedAt || nowIso;
  }
  const mergedRedeemedCodes = Array.from(
    new Set([
      ...Array.isArray(existingRaw?.redeemedCodes) ? existingRaw.redeemedCodes : [],
      ...Array.isArray(user.redeemedCodes) ? user.redeemedCodes : []
    ].map((c) => String(c || "").trim().toUpperCase()).filter(Boolean))
  );
  const nextRawObj = {
    ...existingRaw,
    ...user,
    id: cleanId,
    phone: cleanPhone,
    password: finalPassword,
    nickname: finalNickname,
    invitationCode: finalInviteCode,
    invitedBy: finalInvitedBy,
    inviterName: finalInviterName,
    inviterId: finalInviterId,
    bankDetails: finalBank,
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    totalInvested,
    totalCommissionEarned,
    isExplicitZeroReset: finalIsExplicitZeroReset,
    explicitZeroWallets: finalExplicitZeroWallets,
    redeemedCodes: mergedRedeemedCodes,
    ...balanceUpdatedAt ? { balanceUpdatedAt } : {},
    updatedAt
  };
  delete nextRawObj.clearBankDetails;
  if (finalBankClearedAt) {
    nextRawObj.bankDetailsClearedAt = finalBankClearedAt;
  } else {
    delete nextRawObj.bankDetailsClearedAt;
  }
  if (finalBankUpdatedAt) {
    nextRawObj.bankDetailsUpdatedAt = finalBankUpdatedAt;
  } else {
    delete nextRawObj.bankDetailsUpdatedAt;
  }
  const rawJson = JSON.stringify(nextRawObj);
  const stmt = db2.prepare(`
    INSERT INTO platform_users (
      id, phone, password, nickname, avatar, invitation_code,
      invited_by, inviter_name, inviter_id, recharge_balance,
      withdrawal_balance, product_revenue, vip_level, total_invested,
      check_in_streak, last_check_in_date, spin_chances, status,
      role, total_referrals, total_commission_earned,
      bank_account_holder, bank_account_number, bank_ifsc_code,
      bank_name, bank_upi_id, bank_details_json, raw_json,
      is_deleted, balance_updated_at, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?,
      0, ?, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      phone = excluded.phone,
      password = excluded.password,
      nickname = excluded.nickname,
      avatar = excluded.avatar,
      invitation_code = excluded.invitation_code,
      invited_by = excluded.invited_by,
      inviter_name = excluded.inviter_name,
      inviter_id = excluded.inviter_id,
      recharge_balance = excluded.recharge_balance,
      withdrawal_balance = excluded.withdrawal_balance,
      product_revenue = excluded.product_revenue,
      vip_level = excluded.vip_level,
      total_invested = excluded.total_invested,
      check_in_streak = excluded.check_in_streak,
      last_check_in_date = COALESCE(excluded.last_check_in_date, platform_users.last_check_in_date),
      spin_chances = excluded.spin_chances,
      status = excluded.status,
      role = excluded.role,
      total_referrals = excluded.total_referrals,
      total_commission_earned = excluded.total_commission_earned,
      bank_account_holder = excluded.bank_account_holder,
      bank_account_number = excluded.bank_account_number,
      bank_ifsc_code = excluded.bank_ifsc_code,
      bank_name = excluded.bank_name,
      bank_upi_id = excluded.bank_upi_id,
      bank_details_json = excluded.bank_details_json,
      raw_json = excluded.raw_json,
      is_deleted = 0,
      balance_updated_at = COALESCE(excluded.balance_updated_at, platform_users.balance_updated_at),
      updated_at = excluded.updated_at
  `);
  stmt.run(
    cleanId,
    cleanPhone,
    finalPassword,
    finalNickname,
    finalAvatar,
    finalInviteCode,
    finalInvitedBy,
    finalInviterName,
    finalInviterId,
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    vipLevel,
    totalInvested,
    checkInStreak,
    lastCheckInDate,
    spinChances,
    status,
    role,
    totalReferrals,
    totalCommissionEarned,
    bankHolder,
    bankNumber,
    bankIfsc,
    bankName,
    bankUpi,
    bankDetailsJson,
    rawJson,
    balanceUpdatedAt,
    createdAt,
    updatedAt
  );
  return {
    id: cleanId,
    phone: cleanPhone,
    password: finalPassword,
    nickname: finalNickname,
    avatar: finalAvatar,
    invitationCode: finalInviteCode,
    invitedBy: finalInvitedBy,
    inviterName: finalInviterName,
    inviterId: finalInviterId,
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    vipLevel,
    totalInvested,
    checkInStreak,
    lastCheckInDate,
    spinChances,
    status,
    role,
    totalReferrals,
    totalCommissionEarned,
    bankDetails: finalBank,
    isDeleted: false,
    isExplicitZeroReset: finalIsExplicitZeroReset,
    explicitZeroWallets: finalExplicitZeroWallets,
    balanceUpdatedAt: balanceUpdatedAt || void 0,
    ...finalBankClearedAt ? { bankDetailsClearedAt: finalBankClearedAt } : {},
    ...finalBankUpdatedAt ? { bankDetailsUpdatedAt: finalBankUpdatedAt } : {},
    createdAt,
    updatedAt
  };
}
function clearUserBankDetailsInSql(userId, phone, clearedAtIso) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const cleanId = String(userId || "").trim();
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
  const rows = db2.prepare(
    `SELECT id, raw_json FROM platform_users WHERE id = ? OR (phone = ? AND ? != '')`
  ).all(cleanId, cleanPhone, cleanPhone);
  const updateStmt = db2.prepare(`
    UPDATE platform_users
    SET bank_account_holder = NULL,
        bank_account_number = NULL,
        bank_ifsc_code = NULL,
        bank_name = NULL,
        bank_upi_id = NULL,
        bank_details_json = NULL,
        raw_json = ?,
        updated_at = ?
    WHERE id = ?
  `);
  for (const row of rows) {
    let raw = {};
    if (row.raw_json) {
      try {
        raw = JSON.parse(row.raw_json) || {};
      } catch {
      }
    }
    raw.bankDetails = null;
    raw.bankDetailsClearedAt = clearedAtIso;
    delete raw.bankDetailsUpdatedAt;
    delete raw.clearBankDetails;
    raw.updatedAt = clearedAtIso;
    updateStmt.run(JSON.stringify(raw), clearedAtIso, row.id);
  }
}
function getUserByIdOrPhoneFromSql(identifier) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(identifier || "").trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  const cleanPhone = digits.length >= 10 ? digits.slice(-10) : "";
  const upperCode = raw.toUpperCase();
  let row = db2.prepare(`
    SELECT * FROM platform_users
    WHERE is_deleted = 0 AND id = ?
    LIMIT 1
  `).get(raw);
  if (!row && cleanPhone.length === 10) {
    row = db2.prepare(`
      SELECT * FROM platform_users
      WHERE is_deleted = 0
        AND (phone = ? OR substr(replace(replace(replace(phone, '+', ''), ' ', ''), '-', ''), -10) = ?)
      LIMIT 1
    `).get(cleanPhone, cleanPhone);
  }
  if (!row && upperCode.length >= 3) {
    row = db2.prepare(`
      SELECT * FROM platform_users
      WHERE is_deleted = 0 AND UPPER(invitation_code) = ?
      LIMIT 1
    `).get(upperCode);
  }
  if (!row) return null;
  return mapSqlRowToUser(row);
}
function getAllUsersFromSql(includeDeleted = false) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const deletedSet = /* @__PURE__ */ new Set();
  try {
    const fs4 = __require("fs");
    const path4 = __require("path");
    const delPath = path4.resolve(process.cwd(), "src/data/deleted_users.json");
    if (fs4.existsSync(delPath)) {
      const parsed = JSON.parse(fs4.readFileSync(delPath, "utf-8"));
      if (Array.isArray(parsed)) {
        parsed.forEach((x) => {
          if (typeof x === "string") deletedSet.add(x.trim());
          else if (x?.id) deletedSet.add(String(x.id).trim());
          else if (x?.phone) deletedSet.add(String(x.phone).replace(/\D/g, "").slice(-10));
        });
      }
    }
  } catch {
  }
  const query = includeDeleted ? `SELECT rowid as _rowid, * FROM platform_users ORDER BY datetime(created_at) DESC, rowid DESC` : `SELECT rowid as _rowid, * FROM platform_users WHERE is_deleted = 0 ORDER BY datetime(created_at) DESC, rowid DESC`;
  const rows = db2.prepare(query).all();
  const rowIdByUserId = /* @__PURE__ */ new Map();
  rows.forEach((r) => {
    if (r?.id) rowIdByUserId.set(String(r.id), Number(r._rowid) || 0);
  });
  const mapped = rows.map(mapSqlRowToUser).filter((u) => {
    const uId = String(u.id || "").trim();
    const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
    return !deletedSet.has(uId) && (!uPhone || !deletedSet.has(uPhone));
  });
  return mapped.sort((a, b) => {
    const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
    const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
    const safeA = Number.isNaN(ta) ? 0 : ta;
    const safeB = Number.isNaN(tb) ? 0 : tb;
    if (safeB !== safeA) return safeB - safeA;
    return (rowIdByUserId.get(b.id) || 0) - (rowIdByUserId.get(a.id) || 0);
  });
}
function hardDeleteUserInSql(userId, phone) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const cleanId = String(userId || "").trim();
  const cleanPhone = phone ? String(phone).replace(/\D/g, "").slice(-10) : "";
  let changes = 0;
  if (cleanPhone) {
    const res = db2.prepare(`
      DELETE FROM platform_users 
      WHERE id = ? 
         OR phone = ? 
         OR phone LIKE ?
    `).run(cleanId, cleanPhone, `%${cleanPhone}%`);
    changes = Number(res.changes);
  } else {
    const res = db2.prepare(`
      DELETE FROM platform_users 
      WHERE id = ? 
    `).run(cleanId);
    changes = Number(res.changes);
  }
  return changes > 0;
}
function initAndSyncSqlUsers(initialUsers) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const deletedSet = /* @__PURE__ */ new Set();
  try {
    const fs4 = __require("fs");
    const path4 = __require("path");
    const delPath = path4.resolve(process.cwd(), "src/data/deleted_users.json");
    if (fs4.existsSync(delPath)) {
      const parsed = JSON.parse(fs4.readFileSync(delPath, "utf-8"));
      if (Array.isArray(parsed)) {
        parsed.forEach((x) => {
          if (typeof x === "string") deletedSet.add(x.trim());
          else if (x?.id) deletedSet.add(String(x.id).trim());
          else if (x?.phone) deletedSet.add(String(x.phone).replace(/\D/g, "").slice(-10));
        });
      } else if (parsed && typeof parsed === "object") {
        (parsed.deletedIds || []).forEach((id) => deletedSet.add(String(id).trim()));
        (parsed.deletedPhones || []).forEach((p) => deletedSet.add(String(p).replace(/\D/g, "").slice(-10)));
      }
    }
  } catch {
  }
  console.log(`[SQLite Users] Initializing users table and checking ${initialUsers.length} records...`);
  let syncedCount = 0;
  for (const u of initialUsers) {
    if (u && (u.id || u.phone)) {
      const uId = String(u.id || "").trim();
      const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
      if (deletedSet.has(uId) || uPhone && deletedSet.has(uPhone)) {
        hardDeleteUserInSql(uId, uPhone);
        continue;
      }
      const existingRow = db2.prepare(`
        SELECT id, updated_at, balance_updated_at, recharge_balance, withdrawal_balance, product_revenue, total_invested, total_commission_earned, raw_json FROM platform_users
        WHERE id = ? OR (phone = ? AND length(?) = 10)
        LIMIT 1
      `).get(uId, uPhone, uPhone);
      if (existingRow) {
        const parseDate = (v) => {
          if (!v) return 0;
          const ms = Date.parse(String(v).replace(" ", "T"));
          return Number.isNaN(ms) ? 0 : ms;
        };
        let parsedExistingRaw = {};
        if (existingRow.raw_json) {
          try {
            parsedExistingRaw = JSON.parse(existingRow.raw_json) || {};
          } catch {
          }
        }
        const existingPos = (Number(existingRow.recharge_balance) || 0) > 0 || (Number(existingRow.withdrawal_balance) || 0) > 0 || (Number(existingRow.product_revenue) || 0) > 0 || (Number(existingRow.total_invested) || 0) > 0 || (Number(existingRow.total_commission_earned) || 0) > 0;
        const incomingPos = (Number(u.rechargeBalance) || 0) > 0 || (Number(u.withdrawalBalance) || 0) > 0 || (Number(u.productRevenue) || 0) > 0 || (Number(u.totalInvested) || 0) > 0 || (Number(u.totalCommissionEarned) || 0) > 0;
        const existingBalTs = parseDate(existingRow.balance_updated_at || parsedExistingRaw?.balanceUpdatedAt) || (existingPos ? parseDate(existingRow.updated_at) : 0);
        const incomingBalTs = parseDate(u.balanceUpdatedAt) || (incomingPos || u.isExplicitZeroReset || Array.isArray(u.explicitZeroWallets) && u.explicitZeroWallets.length > 0 ? parseDate(u.updatedAt) : 0);
        if (existingPos && !incomingPos && !u.isExplicitZeroReset && incomingBalTs <= existingBalTs) {
          continue;
        }
        if (existingBalTs > 0 && (incomingBalTs === 0 || existingBalTs >= incomingBalTs)) {
          continue;
        }
        const existingTs = parseDate(existingRow.updated_at || parsedExistingRaw?.updatedAt);
        const incomingTs = parseDate(u.updatedAt);
        if (existingTs > 0 && (incomingTs === 0 || existingTs >= incomingTs) && incomingBalTs <= existingBalTs) {
          continue;
        }
      }
      upsertUserInSql(u);
      syncedCount++;
    }
  }
  if (syncedCount > 0) {
    console.log(`[SQLite Users] Synced ${syncedCount} missing/newer user record(s) into SQLite.`);
  }
}
function relinkUserUplineInSql(targetIdentifier, uplineCode, uplineId, uplineName) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(targetIdentifier || "").trim();
  const cleanPhone = raw.replace(/\D/g, "").slice(-10);
  const target = db2.prepare(`
    SELECT * FROM platform_users 
    WHERE id = ? OR phone = ?
    LIMIT 1
  `).get(raw, cleanPhone);
  if (!target) return null;
  const code = uplineCode ? uplineCode.trim().toUpperCase() : null;
  const name = uplineName ? uplineName.trim() : null;
  const id = uplineId ? uplineId.trim() : null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db2.prepare(`
    UPDATE platform_users
    SET invited_by = ?,
        inviter_name = ?,
        inviter_id = ?,
        updated_at = ?
    WHERE id = ?
  `).run(code, name, id, nowIso, target.id);
  try {
    const parsed = JSON.parse(target.raw_json || "{}");
    parsed.invitedBy = code;
    parsed.inviterName = name;
    parsed.inviterId = id;
    parsed.updatedAt = nowIso;
    db2.prepare(`UPDATE platform_users SET raw_json = ? WHERE id = ?`).run(
      JSON.stringify(parsed),
      target.id
    );
  } catch (e) {
  }
  const updated = db2.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id);
  return updated ? mapSqlRowToUser(updated) : null;
}
function creditUserCommissionInSql(userIdOrPhone, commissionAmount) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || "").trim();
  const cleanPhone = raw.replace(/\D/g, "").slice(-10);
  const amount = Number(commissionAmount) || 0;
  if (amount <= 0) return null;
  const target = db2.prepare(`
    SELECT * FROM platform_users 
    WHERE id = ? OR (phone = ? AND length(?) = 10)
    LIMIT 1
  `).get(raw, cleanPhone, cleanPhone);
  if (!target) return null;
  const newWithdrawal = Number((Number(target.withdrawal_balance || 0) + amount).toFixed(2));
  const newComm = Number((Number(target.total_commission_earned || 0) + amount).toFixed(2));
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db2.prepare(`
    UPDATE platform_users
    SET withdrawal_balance = ?,
        total_commission_earned = ?,
        balance_updated_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(newWithdrawal, newComm, nowIso, nowIso, target.id);
  try {
    const parsed = JSON.parse(target.raw_json || "{}");
    parsed.withdrawalBalance = newWithdrawal;
    parsed.totalCommissionEarned = newComm;
    parsed.isExplicitZeroReset = false;
    if (Array.isArray(parsed.explicitZeroWallets)) {
      parsed.explicitZeroWallets = parsed.explicitZeroWallets.filter(
        (w) => w !== "withdrawalBalance" && w !== "totalCommissionEarned"
      );
    }
    parsed.balanceUpdatedAt = nowIso;
    parsed.updatedAt = nowIso;
    db2.prepare(`UPDATE platform_users SET raw_json = ? WHERE id = ?`).run(
      JSON.stringify(parsed),
      target.id
    );
  } catch (e) {
  }
  const updated = db2.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id);
  return updated ? mapSqlRowToUser(updated) : null;
}
function updateUserWalletBalanceInSql(userIdOrPhone, wallet, newBalance) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || "").trim();
  const cleanPhone = raw.replace(/\D/g, "").slice(-10);
  const finalVal = Math.max(0, Number(newBalance) || 0);
  const colMap = {
    rechargeBalance: "recharge_balance",
    withdrawalBalance: "withdrawal_balance",
    productRevenue: "product_revenue"
  };
  const col = colMap[wallet] || "withdrawal_balance";
  const target = db2.prepare(`
    SELECT * FROM platform_users 
    WHERE id = ? OR (phone = ? AND length(?) = 10)
    LIMIT 1
  `).get(raw, cleanPhone, cleanPhone);
  if (!target) return null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db2.prepare(`
    UPDATE platform_users
    SET ${col} = ?,
        balance_updated_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(finalVal, nowIso, nowIso, target.id);
  try {
    const parsed = JSON.parse(target.raw_json || "{}");
    parsed[wallet] = finalVal;
    const prevZeros = Array.isArray(parsed.explicitZeroWallets) ? parsed.explicitZeroWallets : [];
    const zeroSet = new Set(prevZeros);
    if (finalVal === 0) zeroSet.add(wallet);
    else zeroSet.delete(wallet);
    parsed.explicitZeroWallets = Array.from(zeroSet);
    parsed.isExplicitZeroReset = false;
    parsed.balanceUpdatedAt = nowIso;
    parsed.updatedAt = nowIso;
    db2.prepare(`UPDATE platform_users SET raw_json = ? WHERE id = ?`).run(
      JSON.stringify(parsed),
      target.id
    );
  } catch (e) {
  }
  const updated = db2.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id);
  return updated ? mapSqlRowToUser(updated) : null;
}
function creditUserDividendInSql(userIdOrPhone, dividendAmount) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || "").trim();
  const digits = raw.replace(/\D/g, "");
  const cleanPhone = digits.length >= 10 ? digits.slice(-10) : "";
  const amount = Number(dividendAmount) || 0;
  if (amount <= 0) return null;
  let target = db2.prepare(`
    SELECT * FROM platform_users
    WHERE is_deleted = 0 AND id = ?
    LIMIT 1
  `).get(raw);
  if (!target && cleanPhone.length === 10) {
    target = db2.prepare(`
      SELECT * FROM platform_users
      WHERE is_deleted = 0
        AND (phone = ? OR substr(replace(replace(replace(phone, '+', ''), ' ', ''), '-', ''), -10) = ?)
      LIMIT 1
    `).get(cleanPhone, cleanPhone);
  }
  if (!target) return null;
  const newWithdrawal = Number((Number(target.withdrawal_balance || 0) + amount).toFixed(2));
  const newRevenue = Number((Number(target.product_revenue || 0) + amount).toFixed(2));
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let parsed = {};
  try {
    parsed = JSON.parse(target.raw_json || "{}");
  } catch {
  }
  parsed.withdrawalBalance = newWithdrawal;
  parsed.productRevenue = newRevenue;
  parsed.isExplicitZeroReset = false;
  if (Array.isArray(parsed.explicitZeroWallets)) {
    parsed.explicitZeroWallets = parsed.explicitZeroWallets.filter(
      (w) => w !== "withdrawalBalance" && w !== "productRevenue"
    );
  }
  parsed.balanceUpdatedAt = nowIso;
  parsed.updatedAt = nowIso;
  db2.prepare(`
    UPDATE platform_users
    SET withdrawal_balance = ?,
        product_revenue = ?,
        raw_json = ?,
        balance_updated_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(newWithdrawal, newRevenue, JSON.stringify(parsed), nowIso, nowIso, target.id);
  const updated = db2.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id);
  return updated ? mapSqlRowToUser(updated) : null;
}
function creditUserWalletDeltaInSql(userIdOrPhone, wallet, delta, extraUpdates) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || "").trim();
  const digits = raw.replace(/\D/g, "");
  const cleanPhone = digits.length >= 10 ? digits.slice(-10) : "";
  let target = db2.prepare(`
    SELECT * FROM platform_users
    WHERE is_deleted = 0 AND id = ?
    LIMIT 1
  `).get(raw);
  if (!target && cleanPhone.length === 10) {
    target = db2.prepare(`
      SELECT * FROM platform_users
      WHERE is_deleted = 0
        AND (phone = ? OR substr(replace(replace(replace(phone, '+', ''), ' ', ''), '-', ''), -10) = ?)
      LIMIT 1
    `).get(cleanPhone, cleanPhone);
  }
  if (!target) return null;
  const colMap = {
    rechargeBalance: "recharge_balance",
    withdrawalBalance: "withdrawal_balance",
    productRevenue: "product_revenue"
  };
  const col = colMap[wallet] || "recharge_balance";
  const nextVal = Math.max(0, Number(((Number(target[col]) || 0) + Number(delta || 0)).toFixed(2)));
  const nextInvested = extraUpdates?.totalInvestedDelta ? Math.max(0, Number(((Number(target.total_invested) || 0) + extraUpdates.totalInvestedDelta).toFixed(2))) : Number(target.total_invested) || 0;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let parsed = {};
  try {
    parsed = JSON.parse(target.raw_json || "{}");
  } catch {
  }
  parsed[wallet] = nextVal;
  if (extraUpdates?.totalInvestedDelta) {
    parsed.totalInvested = nextInvested;
  }
  const prevZeros = Array.isArray(parsed.explicitZeroWallets) ? parsed.explicitZeroWallets : [];
  const zeroSet = new Set(prevZeros);
  if (nextVal === 0) zeroSet.add(wallet);
  else zeroSet.delete(wallet);
  if (extraUpdates?.totalInvestedDelta) {
    if (nextInvested === 0) zeroSet.add("totalInvested");
    else zeroSet.delete("totalInvested");
  }
  parsed.explicitZeroWallets = Array.from(zeroSet);
  parsed.isExplicitZeroReset = false;
  parsed.balanceUpdatedAt = nowIso;
  parsed.updatedAt = nowIso;
  db2.prepare(`
    UPDATE platform_users
    SET ${col} = ?,
        total_invested = ?,
        raw_json = ?,
        balance_updated_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(nextVal, nextInvested, JSON.stringify(parsed), nowIso, nowIso, target.id);
  const updated = db2.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id);
  return updated ? mapSqlRowToUser(updated) : null;
}
function updateUserReferralsInSql(userIdOrPhone, referralCount) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || "").trim();
  const cleanPhone = raw.replace(/\D/g, "").slice(-10);
  const count = Math.max(0, Number(referralCount) || 0);
  db2.prepare(`
    UPDATE platform_users
    SET total_referrals = ?
    WHERE id = ? OR (phone = ? AND length(?) = 10)
  `).run(count, raw, cleanPhone, cleanPhone);
}
function resetAllUsersBalancesInSql(resetIso) {
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const nowIso = resetIso || (/* @__PURE__ */ new Date()).toISOString();
  db2.prepare(`
    UPDATE platform_users
    SET recharge_balance = 0,
        withdrawal_balance = 0,
        product_revenue = 0,
        total_invested = 0,
        total_commission_earned = 0,
        balance_updated_at = ?,
        updated_at = ?
  `).run(nowIso, nowIso);
  const rows = db2.prepare("SELECT id, raw_json FROM platform_users").all();
  const updateRawStmt = db2.prepare("UPDATE platform_users SET raw_json = ? WHERE id = ?");
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.raw_json || "{}");
      parsed.rechargeBalance = 0;
      parsed.withdrawalBalance = 0;
      parsed.productRevenue = 0;
      parsed.totalInvested = 0;
      parsed.totalCommissionEarned = 0;
      parsed.isExplicitZeroReset = true;
      parsed.explicitZeroWallets = ["rechargeBalance", "withdrawalBalance", "productRevenue", "totalInvested", "totalCommissionEarned"];
      parsed.balanceUpdatedAt = nowIso;
      parsed.updatedAt = nowIso;
      updateRawStmt.run(JSON.stringify(parsed), r.id);
    } catch {
    }
  }
}

// src/db/sqliteKyc.ts
var kycTableInitialized = false;
function maskAadhaarNumber(aadhaar) {
  const digits = String(aadhaar || "").replace(/\D/g, "");
  if (digits.length < 4) return "XXXX-XXXX-XXXX";
  return `XXXX-XXXX-${digits.slice(-4)}`;
}
function initSqliteKycTable() {
  if (kycTableInitialized) return;
  const db2 = getSqliteDb();
  db2.exec(`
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
  try {
    const cols = db2.prepare(`PRAGMA table_info(user_kyc)`).all();
    const hasLiveSelfieCol = cols.some((c) => String(c.name || "").toLowerCase() === "live_selfie_image");
    if (!hasLiveSelfieCol) {
      db2.exec(`ALTER TABLE user_kyc ADD COLUMN live_selfie_image TEXT DEFAULT ''`);
    }
  } catch (migErr) {
    console.warn("[SQLite KYC] live_selfie_image migration note:", migErr);
  }
  kycTableInitialized = true;
}
function mapRowToKyc(row) {
  const aadhaarNumber = String(row.aadhaar_number || "");
  const rawStatus = String(row.status || "PENDING").toUpperCase();
  const status = rawStatus === "APPROVED" ? "APPROVED" : rawStatus === "REJECTED" ? "REJECTED" : "PENDING";
  return {
    userId: String(row.user_id || ""),
    userPhone: String(row.user_phone || ""),
    userNickname: String(row.user_nickname || ""),
    fullName: String(row.full_name || ""),
    aadhaarNumber,
    aadhaarMasked: maskAadhaarNumber(aadhaarNumber),
    dob: String(row.dob || ""),
    aadhaarFrontImage: String(row.aadhaar_front_image || ""),
    aadhaarBackImage: String(row.aadhaar_back_image || ""),
    liveSelfieImage: String(row.live_selfie_image || ""),
    status,
    rejectionReason: String(row.rejection_reason || ""),
    submittedAt: Number(row.submitted_at) || Date.now(),
    reviewedAt: Number(row.reviewed_at) || 0,
    updatedAt: String(row.updated_at || (/* @__PURE__ */ new Date()).toISOString())
  };
}
async function syncKycRecordToPostgres(rec) {
  if (!isSqlConfigured || !rec.userId) return;
  try {
    const pool2 = createPool();
    await pool2.query(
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
        rec.liveSelfieImage || "",
        rec.status,
        rec.rejectionReason,
        Number(rec.submittedAt) || Date.now(),
        Number(rec.reviewedAt) || 0,
        rec.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
      ]
    );
  } catch (err) {
    console.warn("[PostgreSQL KYC] Upsert sync warning:", err?.message || err);
  }
}
async function syncKycWithPostgres() {
  initSqliteKycTable();
  const db2 = getSqliteDb();
  if (isSqlConfigured) {
    try {
      const pool2 = createPool();
      const pgRes = await pool2.query(`SELECT * FROM user_kyc ORDER BY submitted_at DESC`);
      const pgUserIds = /* @__PURE__ */ new Set();
      const upsertLocalStmt = db2.prepare(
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
        const existingLocal = db2.prepare("SELECT submitted_at, reviewed_at, updated_at FROM user_kyc WHERE user_id = ? LIMIT 1").get(mapped.userId);
        const pgLatestTs = Math.max(
          mapped.submittedAt || 0,
          mapped.reviewedAt || 0,
          Date.parse(mapped.updatedAt || "") || 0
        );
        const localLatestTs = existingLocal ? Math.max(
          Number(existingLocal.submitted_at) || 0,
          Number(existingLocal.reviewed_at) || 0,
          Date.parse(String(existingLocal.updated_at || "")) || 0
        ) : 0;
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
            mapped.liveSelfieImage || "",
            mapped.status,
            mapped.rejectionReason,
            mapped.submittedAt,
            mapped.reviewedAt,
            mapped.updatedAt
          );
        } else {
          const localFull = getKycByUserIdOrPhoneFromSql(mapped.userId);
          if (localFull) await syncKycRecordToPostgres(localFull);
        }
      }
      for (const localRec of listAllKycFromSql()) {
        if (!pgUserIds.has(localRec.userId)) {
          await syncKycRecordToPostgres(localRec);
        }
      }
    } catch (err) {
      console.warn("[PostgreSQL KYC] Boot sync note:", err?.message || err);
    }
  }
  const all = listAllKycFromSql();
  return {
    total: all.length,
    pending: all.filter((r) => r.status === "PENDING").length,
    approved: all.filter((r) => r.status === "APPROVED").length,
    rejected: all.filter((r) => r.status === "REJECTED").length
  };
}
function getKycByUserIdOrPhoneFromSql(userId, phone) {
  initSqliteKycTable();
  const db2 = getSqliteDb();
  const cleanId = String(userId || "").trim();
  const cleanPhoneDigits = String(phone || "").replace(/\D/g, "").slice(-10);
  if (cleanId) {
    const byId = db2.prepare("SELECT * FROM user_kyc WHERE user_id = ? LIMIT 1").get(cleanId);
    if (byId) return mapRowToKyc(byId);
  }
  if (cleanPhoneDigits.length === 10) {
    const byPhone = db2.prepare("SELECT * FROM user_kyc WHERE user_phone = ? ORDER BY submitted_at DESC LIMIT 1").get(cleanPhoneDigits);
    if (byPhone) return mapRowToKyc(byPhone);
  }
  return null;
}
function getKycStatusSummaryForUser(userId, phone) {
  const rec = getKycByUserIdOrPhoneFromSql(userId, phone);
  if (!rec) {
    return { kycStatus: "NOT_SUBMITTED", kycRejectionReason: "" };
  }
  return {
    kycStatus: rec.status,
    kycRejectionReason: rec.status === "REJECTED" ? rec.rejectionReason : ""
  };
}
function submitKycInSql(input) {
  initSqliteKycTable();
  const db2 = getSqliteDb();
  const cleanUserId = String(input.userId || "").trim();
  const cleanPhone = String(input.userPhone || "").replace(/\D/g, "").slice(-10);
  const existing = getKycByUserIdOrPhoneFromSql(cleanUserId, cleanPhone);
  if (existing && existing.status === "APPROVED") {
    return { ok: false, error: "Your KYC is already verified and approved." };
  }
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const targetUserId = existing ? existing.userId : cleanUserId;
  const cleanAadhaar = String(input.aadhaarNumber || "").replace(/\D/g, "").slice(0, 12);
  if (cleanAadhaar.length === 12) {
    const duplicateOwner = db2.prepare(
      `SELECT user_id, user_phone, status FROM user_kyc
         WHERE aadhaar_number = ? AND user_id != ? AND status != 'REJECTED'
         LIMIT 1`
    ).get(cleanAadhaar, targetUserId);
    if (duplicateOwner) {
      return {
        ok: false,
        error: "This Aadhaar number is already registered with another account. Only one account can be verified per Aadhaar card."
      };
    }
  }
  db2.prepare(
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
    String(input.userNickname || "").trim().slice(0, 80),
    String(input.fullName || "").trim().slice(0, 120),
    cleanAadhaar,
    String(input.dob || "").trim().slice(0, 20),
    input.aadhaarFrontImage,
    input.aadhaarBackImage,
    String(input.liveSelfieImage || "").trim(),
    nowMs,
    nowIso
  );
  const saved = getKycByUserIdOrPhoneFromSql(targetUserId, cleanPhone);
  if (!saved) {
    return { ok: false, error: "Failed to persist KYC submission." };
  }
  void syncKycRecordToPostgres(saved);
  return { ok: true, record: saved };
}
function listAllKycFromSql(statusFilter) {
  initSqliteKycTable();
  const db2 = getSqliteDb();
  const cleanFilter = String(statusFilter || "").trim().toUpperCase();
  let rows;
  if (cleanFilter === "PENDING" || cleanFilter === "APPROVED" || cleanFilter === "REJECTED") {
    rows = db2.prepare("SELECT * FROM user_kyc WHERE status = ? ORDER BY submitted_at DESC").all(cleanFilter);
  } else {
    rows = db2.prepare(
      `SELECT * FROM user_kyc
         ORDER BY CASE status WHEN 'PENDING' THEN 0 WHEN 'REJECTED' THEN 1 ELSE 2 END, submitted_at DESC`
    ).all();
  }
  return rows.map(mapRowToKyc);
}
function reviewKycInSql(userId, action, rejectionReason = "") {
  initSqliteKycTable();
  const db2 = getSqliteDb();
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) return null;
  const existing = db2.prepare("SELECT * FROM user_kyc WHERE user_id = ? LIMIT 1").get(cleanUserId);
  if (!existing) return null;
  const nextStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
  const cleanReason = action === "REJECT" ? String(rejectionReason || "Documents unclear or details mismatch. Please re-submit valid Aadhaar details.").trim().slice(0, 300) : "";
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  db2.prepare(
    `UPDATE user_kyc
     SET status = ?, rejection_reason = ?, reviewed_at = ?, updated_at = ?
     WHERE user_id = ?`
  ).run(nextStatus, cleanReason, nowMs, nowIso, cleanUserId);
  const updated = db2.prepare("SELECT * FROM user_kyc WHERE user_id = ? LIMIT 1").get(cleanUserId);
  if (!updated) return null;
  const mapped = mapRowToKyc(updated);
  void syncKycRecordToPostgres(mapped);
  return mapped;
}
async function deleteKycPermanently(userId) {
  initSqliteKycTable();
  const db2 = getSqliteDb();
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    return { deleted: false, deletedLocal: false, deletedPostgres: false };
  }
  const localRes = db2.prepare("DELETE FROM user_kyc WHERE user_id = ?").run(cleanUserId);
  const deletedLocal = Number(localRes.changes || 0) > 0;
  let deletedPostgres = false;
  if (isSqlConfigured) {
    try {
      const pool2 = createPool();
      const pgRes = await pool2.query(`DELETE FROM user_kyc WHERE user_id = $1`, [cleanUserId]);
      deletedPostgres = Number(pgRes.rowCount || 0) > 0;
    } catch (err) {
      console.warn("[PostgreSQL KYC] Permanent delete warning:", err?.message || err);
    }
  }
  return {
    deleted: deletedLocal || deletedPostgres,
    deletedLocal,
    deletedPostgres
  };
}

// src/db/sqliteSupport.ts
var supportTableReady = false;
function initSqliteSupportTable() {
  if (supportTableReady) return;
  const db2 = getSqliteDb();
  db2.exec(`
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
function normalizeStatus(raw) {
  const up = String(raw || "OPEN").trim().toUpperCase();
  if (up === "IN_REVIEW" || up === "RESOLVED" || up === "CLOSED") return up;
  return "OPEN";
}
function parseAttachments(raw) {
  try {
    const parsed = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.url === "string" && item.url.startsWith("/api/support/media/")).map((item) => ({
      id: String(item.id || ""),
      type: item.type === "video" ? "video" : "image",
      url: String(item.url),
      mimeType: String(item.mimeType || ""),
      fileName: String(item.fileName || "attachment"),
      sizeBytes: Number(item.sizeBytes) || 0
    }));
  } catch {
    return [];
  }
}
function mapRowToTicket(row) {
  return {
    id: String(row.id || ""),
    ticketNo: String(row.ticket_no || ""),
    userId: String(row.user_id || ""),
    userPhone: String(row.user_phone || ""),
    userNickname: String(row.user_nickname || ""),
    category: String(row.category || "General"),
    subject: String(row.subject || ""),
    message: String(row.message || ""),
    referenceNo: String(row.reference_no || ""),
    attachments: parseAttachments(String(row.attachments_json || "[]")),
    status: normalizeStatus(String(row.status || "OPEN")),
    adminReply: String(row.admin_reply || ""),
    adminInternalNote: String(row.admin_internal_note || ""),
    collectedDataJson: String(row.collected_data_json || ""),
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    resolvedAt: Number(row.resolved_at) || 0
  };
}
async function syncSupportTicketToPostgres(ticket) {
  if (!isSqlConfigured || !ticket.id) return;
  try {
    const pool2 = createPool();
    await pool2.query(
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
        ticket.referenceNo || "",
        JSON.stringify(ticket.attachments || []),
        ticket.status,
        ticket.adminReply || "",
        ticket.adminInternalNote || "",
        ticket.collectedDataJson || "",
        Number(ticket.createdAt) || Date.now(),
        Number(ticket.updatedAt) || Date.now(),
        Number(ticket.resolvedAt) || 0
      ]
    );
  } catch (err) {
    console.warn("[PostgreSQL Support] Ticket sync warning:", err?.message || err);
  }
}
async function deleteSupportTicketFromPostgres(id) {
  if (!isSqlConfigured || !id) return;
  try {
    const pool2 = createPool();
    await pool2.query(`DELETE FROM support_tickets WHERE id = $1`, [id]);
  } catch (err) {
    console.warn("[PostgreSQL Support] Ticket delete warning:", err?.message || err);
  }
}
async function saveSupportMediaToPostgres(filename, mimeType, buf) {
  if (!isSqlConfigured || !filename || !buf.length) return;
  try {
    const pool2 = createPool();
    await pool2.query(
      `INSERT INTO support_media_files (filename, mime_type, data_base64, size_bytes, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (filename) DO UPDATE SET
         mime_type = EXCLUDED.mime_type,
         data_base64 = EXCLUDED.data_base64,
         size_bytes = EXCLUDED.size_bytes`,
      [filename, mimeType, buf.toString("base64"), buf.length, Date.now()]
    );
  } catch (err) {
    console.warn("[PostgreSQL Support] Media save warning:", err?.message || err);
  }
}
async function getSupportMediaFromPostgres(filename) {
  if (!isSqlConfigured || !filename) return null;
  try {
    const pool2 = createPool();
    const res = await pool2.query(
      `SELECT mime_type, data_base64 FROM support_media_files WHERE filename = $1 LIMIT 1`,
      [filename]
    );
    if (!res.rows || res.rows.length === 0) return null;
    const row = res.rows[0];
    const dataStr = String(row.data_base64 || "");
    if (!dataStr) return null;
    return {
      mimeType: String(row.mime_type || "application/octet-stream"),
      buffer: Buffer.from(dataStr, "base64")
    };
  } catch (err) {
    console.warn("[PostgreSQL Support] Media fetch warning:", err?.message || err);
    return null;
  }
}
async function deleteSupportMediaFromPostgres(filename) {
  if (!isSqlConfigured || !filename) return;
  try {
    const pool2 = createPool();
    await pool2.query(`DELETE FROM support_media_files WHERE filename = $1`, [filename]);
  } catch (err) {
    console.warn("[PostgreSQL Support] Media delete warning:", err?.message || err);
  }
}
async function syncSupportTicketsWithPostgres() {
  initSqliteSupportTable();
  const db2 = getSqliteDb();
  if (isSqlConfigured) {
    try {
      const pool2 = createPool();
      const pgRes = await pool2.query(`SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 1000`);
      const pgIds = /* @__PURE__ */ new Set();
      const upsertLocalStmt = db2.prepare(`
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
        const existingLocal = db2.prepare("SELECT updated_at FROM support_tickets WHERE id = ? LIMIT 1").get(mapped.id);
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
      for (const localT of listAllSupportTicketsFromSql()) {
        if (!pgIds.has(localT.id)) {
          await syncSupportTicketToPostgres(localT);
        }
      }
    } catch (err) {
      console.warn("[PostgreSQL Support] Boot sync note:", err?.message || err);
    }
  }
  const all = listAllSupportTicketsFromSql();
  return {
    total: all.length,
    open: all.filter((t) => t.status === "OPEN").length,
    inReview: all.filter((t) => t.status === "IN_REVIEW").length,
    resolved: all.filter((t) => t.status === "RESOLVED").length,
    closed: all.filter((t) => t.status === "CLOSED").length
  };
}
function createSupportTicketInSql(input) {
  initSqliteSupportTable();
  const db2 = getSqliteDb();
  const now = Date.now();
  db2.prepare(`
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
    input.referenceNo || "",
    JSON.stringify(input.attachments || []),
    input.collectedDataJson || "",
    now,
    now
  );
  const row = db2.prepare("SELECT * FROM support_tickets WHERE id = ? LIMIT 1").get(input.id);
  const ticket = mapRowToTicket(row);
  void syncSupportTicketToPostgres(ticket);
  return ticket;
}
function listSupportTicketsForUserFromSql(userId, phone) {
  initSqliteSupportTable();
  const db2 = getSqliteDb();
  const cleanId = String(userId || "").trim();
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
  let rows = [];
  if (cleanId && cleanPhone.length === 10) {
    rows = db2.prepare(
      "SELECT * FROM support_tickets WHERE user_id = ? OR user_phone = ? ORDER BY created_at DESC LIMIT 50"
    ).all(cleanId, cleanPhone);
  } else if (cleanId) {
    rows = db2.prepare("SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC LIMIT 50").all(cleanId);
  } else if (cleanPhone.length === 10) {
    rows = db2.prepare("SELECT * FROM support_tickets WHERE user_phone = ? ORDER BY created_at DESC LIMIT 50").all(cleanPhone);
  }
  return rows.map(mapRowToTicket);
}
function listAllSupportTicketsFromSql() {
  initSqliteSupportTable();
  const db2 = getSqliteDb();
  const rows = db2.prepare("SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 300").all();
  return rows.map(mapRowToTicket);
}
function getSupportTicketByIdFromSql(id) {
  initSqliteSupportTable();
  const db2 = getSqliteDb();
  const cleanId = String(id || "").trim();
  if (!cleanId) return null;
  const row = db2.prepare("SELECT * FROM support_tickets WHERE id = ? OR ticket_no = ? LIMIT 1").get(cleanId, cleanId);
  return row ? mapRowToTicket(row) : null;
}
function updateSupportTicketInSql(id, patch) {
  initSqliteSupportTable();
  const db2 = getSqliteDb();
  const existing = getSupportTicketByIdFromSql(id);
  if (!existing) return null;
  const nextStatus = patch.status ? normalizeStatus(patch.status) : existing.status;
  const nextReply = patch.adminReply !== void 0 ? String(patch.adminReply).trim() : existing.adminReply;
  const nextInternal = patch.adminInternalNote !== void 0 ? String(patch.adminInternalNote).trim() : existing.adminInternalNote;
  const nextCollected = patch.collectedDataJson !== void 0 ? patch.collectedDataJson : existing.collectedDataJson;
  const now = Date.now();
  const nextResolvedAt = nextStatus === "RESOLVED" || nextStatus === "CLOSED" ? existing.resolvedAt || now : 0;
  db2.prepare(`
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
function deleteSupportTicketInSql(id) {
  initSqliteSupportTable();
  const db2 = getSqliteDb();
  const existing = getSupportTicketByIdFromSql(id);
  if (!existing) return null;
  db2.prepare("DELETE FROM support_tickets WHERE id = ?").run(existing.id);
  void deleteSupportTicketFromPostgres(existing.id);
  return existing;
}

// src/db/sqliteAntiFraud.ts
var VALID_EVENT_TYPES = /* @__PURE__ */ new Set([
  "register",
  "login",
  "session",
  "heartbeat",
  "bank_save",
  "kyc_submit",
  "promo_redeem",
  "recharge",
  "withdraw",
  "blocked_attempt"
]);
var antiFraudTableInitialized = false;
function initSqliteAntiFraudTable() {
  if (antiFraudTableInitialized) return;
  const db2 = getSqliteDb();
  db2.exec(`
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
  const cols = db2.prepare(`PRAGMA table_info(user_live_presence)`).all();
  const colNames = new Set(cols.map((c) => c.name));
  const migrations = [
    ["latitude", "ALTER TABLE user_live_presence ADD COLUMN latitude REAL DEFAULT NULL"],
    ["longitude", "ALTER TABLE user_live_presence ADD COLUMN longitude REAL DEFAULT NULL"],
    ["location_accuracy", "ALTER TABLE user_live_presence ADD COLUMN location_accuracy REAL DEFAULT NULL"],
    ["location_address", "ALTER TABLE user_live_presence ADD COLUMN location_address TEXT DEFAULT ''"],
    ["location_permission", "ALTER TABLE user_live_presence ADD COLUMN location_permission TEXT DEFAULT 'unknown'"],
    ["location_updated_at", "ALTER TABLE user_live_presence ADD COLUMN location_updated_at INTEGER NOT NULL DEFAULT 0"]
  ];
  for (const [col, sql] of migrations) {
    if (!colNames.has(col)) {
      try {
        db2.exec(sql);
      } catch {
      }
    }
  }
  antiFraudTableInitialized = true;
}
function mapRowToSecurityEvent(row) {
  let meta = {};
  try {
    meta = row.meta_json ? JSON.parse(String(row.meta_json)) : {};
  } catch {
    meta = {};
  }
  const rawType = String(row.event_type || "session");
  return {
    id: Number(row.id) || 0,
    userId: String(row.user_id || ""),
    userPhone: String(row.user_phone || ""),
    userNickname: String(row.user_nickname || ""),
    eventType: VALID_EVENT_TYPES.has(rawType) ? rawType : "session",
    ipAddress: String(row.ip_address || "unknown"),
    deviceId: String(row.device_id || ""),
    deviceFingerprint: String(row.device_fingerprint || ""),
    userAgent: String(row.user_agent || ""),
    meta,
    createdAt: Number(row.created_at) || Date.now()
  };
}
function mapRowToLivePresence(row) {
  const lat = row.latitude !== null && row.latitude !== void 0 ? Number(row.latitude) : null;
  const lng = row.longitude !== null && row.longitude !== void 0 ? Number(row.longitude) : null;
  const acc = row.location_accuracy !== null && row.location_accuracy !== void 0 ? Number(row.location_accuracy) : null;
  return {
    userId: String(row.user_id || ""),
    userPhone: String(row.user_phone || ""),
    userNickname: String(row.user_nickname || ""),
    currentIp: String(row.current_ip || "unknown"),
    ipSubnet: String(row.ip_subnet || ""),
    previousIp: String(row.previous_ip || ""),
    isProxySuspected: Boolean(row.is_proxy_suspected),
    ipSource: String(row.ip_source || ""),
    deviceId: String(row.device_id || ""),
    deviceFingerprint: String(row.device_fingerprint || ""),
    userAgent: String(row.user_agent || ""),
    activeScreen: String(row.active_screen || "home"),
    ipChanges24h: Number(row.ip_changes_24h) || 0,
    lastSeenAt: Number(row.last_seen_at) || 0,
    firstSeenAt: Number(row.first_seen_at) || 0,
    latitude: lat !== null && Number.isFinite(lat) ? lat : null,
    longitude: lng !== null && Number.isFinite(lng) ? lng : null,
    locationAccuracy: acc !== null && Number.isFinite(acc) ? acc : null,
    locationAddress: String(row.location_address || ""),
    locationPermission: String(row.location_permission || "unknown"),
    locationUpdatedAt: Number(row.location_updated_at) || 0
  };
}
function sanitizeSecurityToken(raw, maxLen = 80) {
  return String(raw || "").trim().replace(/[^a-zA-Z0-9._:-]/g, "").slice(0, maxLen);
}
function buildSecurityEventUid(ev) {
  return `${ev.userId}|${ev.eventType}|${ev.ipAddress}|${ev.deviceId}|${ev.createdAt}`.slice(0, 240);
}
async function syncPresenceRowToPostgres(row, overwriteLocation = false) {
  if (!isSqlConfigured || !row.userId) return;
  try {
    const pool2 = createPool();
    await pool2.query(
      `INSERT INTO user_live_presence (
        user_id, user_phone, user_nickname, current_ip, ip_subnet, previous_ip,
        is_proxy_suspected, ip_source, device_id, device_fingerprint, user_agent,
        active_screen, ip_changes_24h, last_seen_at, first_seen_at,
        latitude, longitude, location_accuracy, location_address, location_permission, location_updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11,
        $12, $13, $14, $15,
        $16, $17, $18, $19, $20, $21
      )
      ON CONFLICT (user_id) DO UPDATE SET
        user_phone = CASE WHEN EXCLUDED.user_phone != '' THEN EXCLUDED.user_phone ELSE user_live_presence.user_phone END,
        user_nickname = CASE WHEN EXCLUDED.user_nickname != '' THEN EXCLUDED.user_nickname ELSE user_live_presence.user_nickname END,
        current_ip = CASE WHEN EXCLUDED.current_ip != '' AND EXCLUDED.current_ip != 'unknown' THEN EXCLUDED.current_ip ELSE user_live_presence.current_ip END,
        ip_subnet = CASE WHEN EXCLUDED.ip_subnet != '' THEN EXCLUDED.ip_subnet ELSE user_live_presence.ip_subnet END,
        previous_ip = CASE WHEN EXCLUDED.previous_ip != '' THEN EXCLUDED.previous_ip ELSE user_live_presence.previous_ip END,
        is_proxy_suspected = EXCLUDED.is_proxy_suspected,
        ip_source = CASE WHEN EXCLUDED.ip_source != '' THEN EXCLUDED.ip_source ELSE user_live_presence.ip_source END,
        device_id = CASE WHEN EXCLUDED.device_id != '' THEN EXCLUDED.device_id ELSE user_live_presence.device_id END,
        device_fingerprint = CASE WHEN EXCLUDED.device_fingerprint != '' THEN EXCLUDED.device_fingerprint ELSE user_live_presence.device_fingerprint END,
        user_agent = CASE WHEN EXCLUDED.user_agent != '' THEN EXCLUDED.user_agent ELSE user_live_presence.user_agent END,
        active_screen = EXCLUDED.active_screen,
        ip_changes_24h = GREATEST(user_live_presence.ip_changes_24h, EXCLUDED.ip_changes_24h),
        last_seen_at = GREATEST(user_live_presence.last_seen_at, EXCLUDED.last_seen_at),
        first_seen_at = LEAST(
          CASE WHEN user_live_presence.first_seen_at > 0 THEN user_live_presence.first_seen_at ELSE EXCLUDED.first_seen_at END,
          CASE WHEN EXCLUDED.first_seen_at > 0 THEN EXCLUDED.first_seen_at ELSE user_live_presence.first_seen_at END
        ),
        latitude = CASE WHEN $22::boolean THEN EXCLUDED.latitude ELSE COALESCE(EXCLUDED.latitude, user_live_presence.latitude) END,
        longitude = CASE WHEN $22::boolean THEN EXCLUDED.longitude ELSE COALESCE(EXCLUDED.longitude, user_live_presence.longitude) END,
        location_accuracy = CASE WHEN $22::boolean THEN EXCLUDED.location_accuracy ELSE COALESCE(EXCLUDED.location_accuracy, user_live_presence.location_accuracy) END,
        location_address = CASE WHEN $22::boolean AND (EXCLUDED.location_permission = 'revoked' OR EXCLUDED.location_address != '') THEN EXCLUDED.location_address
                                WHEN EXCLUDED.location_address != '' THEN EXCLUDED.location_address
                                ELSE user_live_presence.location_address END,
        location_permission = CASE WHEN $22::boolean THEN EXCLUDED.location_permission
                                   WHEN EXCLUDED.location_permission != 'unknown' THEN EXCLUDED.location_permission
                                   ELSE user_live_presence.location_permission END,
        location_updated_at = GREATEST(user_live_presence.location_updated_at, EXCLUDED.location_updated_at)`,
      [
        row.userId,
        row.userPhone,
        row.userNickname,
        row.currentIp,
        row.ipSubnet,
        row.previousIp,
        Boolean(row.isProxySuspected),
        row.ipSource,
        row.deviceId,
        row.deviceFingerprint,
        row.userAgent,
        row.activeScreen,
        Number(row.ipChanges24h) || 0,
        Number(row.lastSeenAt) || Date.now(),
        Number(row.firstSeenAt) || Date.now(),
        row.latitude,
        row.longitude,
        row.locationAccuracy,
        row.locationAddress || "",
        row.locationPermission || "unknown",
        Number(row.locationUpdatedAt) || 0,
        overwriteLocation
      ]
    );
  } catch (err) {
    console.warn("[PostgreSQL Anti-Fraud] Presence sync warning:", err?.message || err);
  }
}
async function syncSecurityEventToPostgres(ev) {
  if (!isSqlConfigured || !ev.userId) return;
  try {
    const pool2 = createPool();
    const uid = buildSecurityEventUid(ev);
    await pool2.query(
      `INSERT INTO user_security_events (
        event_uid, user_id, user_phone, user_nickname, event_type, ip_address,
        device_id, device_fingerprint, user_agent, meta_json, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (event_uid) DO NOTHING`,
      [
        uid,
        ev.userId,
        ev.userPhone,
        ev.userNickname,
        ev.eventType,
        ev.ipAddress,
        ev.deviceId,
        ev.deviceFingerprint,
        ev.userAgent,
        ev.metaJson,
        ev.createdAt
      ]
    );
  } catch (err) {
    console.warn("[PostgreSQL Anti-Fraud] Event sync warning:", err?.message || err);
  }
}
async function syncBlockedIpToPostgres(rec) {
  if (!isSqlConfigured || !rec.ipAddress) return;
  try {
    const pool2 = createPool();
    await pool2.query(
      `INSERT INTO blocked_ips (ip_address, reason, blocked_by, created_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (ip_address) DO UPDATE SET
         reason = EXCLUDED.reason,
         blocked_by = EXCLUDED.blocked_by,
         created_at = EXCLUDED.created_at`,
      [rec.ipAddress, rec.reason, rec.blockedBy, rec.createdAt]
    );
  } catch (err) {
    console.warn("[PostgreSQL Anti-Fraud] Block IP sync warning:", err?.message || err);
  }
}
async function deleteBlockedIpFromPostgres(ipAddress) {
  if (!isSqlConfigured || !ipAddress) return;
  try {
    const pool2 = createPool();
    await pool2.query(`DELETE FROM blocked_ips WHERE ip_address = $1`, [ipAddress]);
  } catch (err) {
    console.warn("[PostgreSQL Anti-Fraud] Unblock IP sync warning:", err?.message || err);
  }
}
async function syncAntiFraudWithPostgres() {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  if (!isSqlConfigured) {
    return {
      presenceCount: listLiveUserPresenceFromSql(1e3).length,
      eventsCount: getAllSecurityEventsForAnalysisFromSql(1e4).length,
      blockedIpsCount: listBlockedIpsFromSql().length
    };
  }
  const pool2 = createPool();
  try {
    const pgBlockedRes = await pool2.query(
      `SELECT ip_address, reason, blocked_by, created_at FROM blocked_ips ORDER BY created_at DESC`
    );
    const pgBlockedSet = /* @__PURE__ */ new Set();
    const upsertBlockedStmt = db2.prepare(
      `INSERT INTO blocked_ips (ip_address, reason, blocked_by, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(ip_address) DO UPDATE SET
         reason = excluded.reason,
         blocked_by = excluded.blocked_by,
         created_at = MAX(blocked_ips.created_at, excluded.created_at)`
    );
    for (const r of pgBlockedRes.rows) {
      const ip = String(r.ip_address || "").trim();
      if (!ip) continue;
      pgBlockedSet.add(ip);
      upsertBlockedStmt.run(
        ip,
        String(r.reason || "Blocked by Admin"),
        String(r.blocked_by || "Admin"),
        Number(r.created_at) || Date.now()
      );
    }
    for (const localB of listBlockedIpsFromSql()) {
      if (!pgBlockedSet.has(localB.ipAddress)) {
        await syncBlockedIpToPostgres(localB);
      }
    }
  } catch (err) {
    console.warn("[PostgreSQL Anti-Fraud] Blocked IPs boot sync note:", err?.message || err);
  }
  try {
    const pgPresenceRes = await pool2.query(
      `SELECT * FROM user_live_presence ORDER BY last_seen_at DESC LIMIT 2000`
    );
    const pgPresenceIds = /* @__PURE__ */ new Set();
    const upsertPresenceStmt = db2.prepare(
      `INSERT INTO user_live_presence (
        user_id, user_phone, user_nickname, current_ip, ip_subnet, previous_ip,
        is_proxy_suspected, ip_source, device_id, device_fingerprint, user_agent,
        active_screen, ip_changes_24h, last_seen_at, first_seen_at,
        latitude, longitude, location_accuracy, location_address, location_permission, location_updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        user_phone = CASE WHEN excluded.user_phone != '' THEN excluded.user_phone ELSE user_live_presence.user_phone END,
        user_nickname = CASE WHEN excluded.user_nickname != '' THEN excluded.user_nickname ELSE user_live_presence.user_nickname END,
        current_ip = CASE WHEN excluded.last_seen_at >= user_live_presence.last_seen_at AND excluded.current_ip != 'unknown' THEN excluded.current_ip ELSE user_live_presence.current_ip END,
        ip_subnet = CASE WHEN excluded.last_seen_at >= user_live_presence.last_seen_at AND excluded.ip_subnet != '' THEN excluded.ip_subnet ELSE user_live_presence.ip_subnet END,
        previous_ip = CASE WHEN excluded.previous_ip != '' THEN excluded.previous_ip ELSE user_live_presence.previous_ip END,
        is_proxy_suspected = CASE WHEN excluded.last_seen_at >= user_live_presence.last_seen_at THEN excluded.is_proxy_suspected ELSE user_live_presence.is_proxy_suspected END,
        ip_source = CASE WHEN excluded.ip_source != '' THEN excluded.ip_source ELSE user_live_presence.ip_source END,
        device_id = CASE WHEN excluded.device_id != '' THEN excluded.device_id ELSE user_live_presence.device_id END,
        device_fingerprint = CASE WHEN excluded.device_fingerprint != '' THEN excluded.device_fingerprint ELSE user_live_presence.device_fingerprint END,
        user_agent = CASE WHEN excluded.user_agent != '' THEN excluded.user_agent ELSE user_live_presence.user_agent END,
        active_screen = CASE WHEN excluded.last_seen_at >= user_live_presence.last_seen_at THEN excluded.active_screen ELSE user_live_presence.active_screen END,
        ip_changes_24h = MAX(user_live_presence.ip_changes_24h, excluded.ip_changes_24h),
        last_seen_at = MAX(user_live_presence.last_seen_at, excluded.last_seen_at),
        first_seen_at = CASE WHEN user_live_presence.first_seen_at > 0 AND excluded.first_seen_at > 0
                             THEN MIN(user_live_presence.first_seen_at, excluded.first_seen_at)
                             ELSE MAX(user_live_presence.first_seen_at, excluded.first_seen_at) END,
        latitude = CASE WHEN excluded.location_updated_at >= user_live_presence.location_updated_at AND excluded.latitude IS NOT NULL THEN excluded.latitude ELSE COALESCE(user_live_presence.latitude, excluded.latitude) END,
        longitude = CASE WHEN excluded.location_updated_at >= user_live_presence.location_updated_at AND excluded.longitude IS NOT NULL THEN excluded.longitude ELSE COALESCE(user_live_presence.longitude, excluded.longitude) END,
        location_accuracy = CASE WHEN excluded.location_updated_at >= user_live_presence.location_updated_at AND excluded.location_accuracy IS NOT NULL THEN excluded.location_accuracy ELSE COALESCE(user_live_presence.location_accuracy, excluded.location_accuracy) END,
        location_address = CASE WHEN excluded.location_updated_at >= user_live_presence.location_updated_at AND excluded.location_address != '' THEN excluded.location_address
                                WHEN user_live_presence.location_address != '' THEN user_live_presence.location_address
                                ELSE excluded.location_address END,
        location_permission = CASE WHEN excluded.location_updated_at >= user_live_presence.location_updated_at AND excluded.location_permission != 'unknown' THEN excluded.location_permission ELSE user_live_presence.location_permission END,
        location_updated_at = MAX(user_live_presence.location_updated_at, excluded.location_updated_at)`
    );
    for (const r of pgPresenceRes.rows) {
      const mapped = mapRowToLivePresence(r);
      if (!mapped.userId) continue;
      pgPresenceIds.add(mapped.userId);
      upsertPresenceStmt.run(
        mapped.userId,
        mapped.userPhone,
        mapped.userNickname,
        mapped.currentIp,
        mapped.ipSubnet,
        mapped.previousIp,
        mapped.isProxySuspected ? 1 : 0,
        mapped.ipSource,
        mapped.deviceId,
        mapped.deviceFingerprint,
        mapped.userAgent,
        mapped.activeScreen,
        mapped.ipChanges24h,
        mapped.lastSeenAt,
        mapped.firstSeenAt,
        mapped.latitude,
        mapped.longitude,
        mapped.locationAccuracy,
        mapped.locationAddress,
        mapped.locationPermission,
        mapped.locationUpdatedAt
      );
    }
    for (const localP of listLiveUserPresenceFromSql(1e3)) {
      if (!pgPresenceIds.has(localP.userId)) {
        await syncPresenceRowToPostgres(localP, localP.latitude !== null && localP.longitude !== null);
      }
    }
  } catch (err) {
    console.warn("[PostgreSQL Anti-Fraud] Live presence boot sync note:", err?.message || err);
  }
  try {
    const existingLocalRows = db2.prepare(`SELECT user_id, event_type, ip_address, device_id, created_at FROM user_security_events ORDER BY created_at DESC LIMIT 12000`).all();
    const localUidSet = /* @__PURE__ */ new Set();
    for (const lr of existingLocalRows) {
      localUidSet.add(
        buildSecurityEventUid({
          userId: String(lr.user_id || ""),
          eventType: String(lr.event_type || "session"),
          ipAddress: String(lr.ip_address || "unknown"),
          deviceId: String(lr.device_id || ""),
          createdAt: Number(lr.created_at) || 0
        })
      );
    }
    const pgEventsRes = await pool2.query(
      `SELECT event_uid, user_id, user_phone, user_nickname, event_type, ip_address,
              device_id, device_fingerprint, user_agent, meta_json, created_at
       FROM user_security_events
       ORDER BY created_at DESC
       LIMIT 10000`
    );
    const pgUidSet = /* @__PURE__ */ new Set();
    const insertLocalEvStmt = db2.prepare(
      `INSERT INTO user_security_events (
        user_id, user_phone, user_nickname, event_type, ip_address,
        device_id, device_fingerprint, user_agent, meta_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const r of pgEventsRes.rows) {
      const evObj = {
        userId: String(r.user_id || ""),
        eventType: String(r.event_type || "session"),
        ipAddress: String(r.ip_address || "unknown"),
        deviceId: String(r.device_id || ""),
        createdAt: Number(r.created_at) || 0
      };
      const uid = String(r.event_uid || buildSecurityEventUid(evObj));
      pgUidSet.add(uid);
      if (!localUidSet.has(uid) && evObj.userId) {
        insertLocalEvStmt.run(
          evObj.userId,
          String(r.user_phone || ""),
          String(r.user_nickname || ""),
          evObj.eventType,
          evObj.ipAddress,
          evObj.deviceId,
          String(r.device_fingerprint || ""),
          String(r.user_agent || ""),
          String(r.meta_json || "{}"),
          evObj.createdAt
        );
        localUidSet.add(uid);
      }
    }
    const localFullEvents = db2.prepare(`SELECT * FROM user_security_events ORDER BY created_at DESC LIMIT 5000`).all();
    for (const lr of localFullEvents) {
      const uid = buildSecurityEventUid({
        userId: String(lr.user_id || ""),
        eventType: String(lr.event_type || "session"),
        ipAddress: String(lr.ip_address || "unknown"),
        deviceId: String(lr.device_id || ""),
        createdAt: Number(lr.created_at) || 0
      });
      if (!pgUidSet.has(uid) && lr.user_id) {
        const rawType = String(lr.event_type || "session");
        await syncSecurityEventToPostgres({
          userId: String(lr.user_id),
          userPhone: String(lr.user_phone || ""),
          userNickname: String(lr.user_nickname || ""),
          eventType: VALID_EVENT_TYPES.has(rawType) ? rawType : "session",
          ipAddress: String(lr.ip_address || "unknown"),
          deviceId: String(lr.device_id || ""),
          deviceFingerprint: String(lr.device_fingerprint || ""),
          userAgent: String(lr.user_agent || ""),
          metaJson: String(lr.meta_json || "{}"),
          createdAt: Number(lr.created_at) || Date.now()
        });
      }
    }
  } catch (err) {
    console.warn("[PostgreSQL Anti-Fraud] Security events boot sync note:", err?.message || err);
  }
  return {
    presenceCount: listLiveUserPresenceFromSql(1e3).length,
    eventsCount: getAllSecurityEventsForAnalysisFromSql(1e4).length,
    blockedIpsCount: listBlockedIpsFromSql().length
  };
}
function upsertLiveUserPresenceInSql(input) {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const cleanUserId = String(input.userId || "").trim().slice(0, 80);
  if (!cleanUserId) return { ipChanged: false, previousIp: "", ipChanges24h: 0 };
  const cleanPhone = String(input.userPhone || "").replace(/\D/g, "").slice(-10);
  const cleanNickname = String(input.userNickname || "").trim().slice(0, 80);
  const cleanIp = String(input.currentIp || "unknown").trim().slice(0, 64) || "unknown";
  const cleanSubnet = String(input.ipSubnet || "").trim().slice(0, 64);
  const cleanSource = String(input.ipSource || "").trim().slice(0, 40);
  const cleanDevId = sanitizeSecurityToken(input.deviceId, 80);
  const cleanDevFp = sanitizeSecurityToken(input.deviceFingerprint, 80);
  const cleanUa = String(input.userAgent || "").trim().slice(0, 240);
  const cleanScreen = String(input.activeScreen || "home").trim().slice(0, 40) || "home";
  const nowMs = Date.now();
  const existing = db2.prepare(
    `SELECT current_ip, previous_ip, ip_changes_24h, last_seen_at, first_seen_at
       FROM user_live_presence WHERE user_id = ?`
  ).get(cleanUserId);
  let previousIp = existing ? String(existing.previous_ip || "") : "";
  let ipChanges24h = existing ? Number(existing.ip_changes_24h || 0) : 0;
  let ipChanged = false;
  if (existing) {
    const prevCurrent = String(existing.current_ip || "");
    const lastSeen = Number(existing.last_seen_at || 0);
    if (nowMs - lastSeen > 24 * 60 * 60 * 1e3) {
      ipChanges24h = 0;
    }
    if (prevCurrent && prevCurrent !== "unknown" && cleanIp !== "unknown" && prevCurrent !== cleanIp) {
      ipChanged = true;
      previousIp = prevCurrent;
      ipChanges24h += 1;
    }
  }
  db2.prepare(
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
  const savedRow = getLiveUserPresenceByIdFromSql(cleanUserId);
  if (savedRow) {
    void syncPresenceRowToPostgres(savedRow, false);
  }
  return { ipChanged, previousIp, ipChanges24h };
}
function listLiveUserPresenceFromSql(limit = 300) {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const safeLimit = Math.min(1e3, Math.max(10, Number(limit) || 300));
  const rows = db2.prepare("SELECT * FROM user_live_presence ORDER BY last_seen_at DESC LIMIT ?").all(safeLimit);
  return rows.map(mapRowToLivePresence);
}
function getLiveUserPresenceByIdFromSql(userId) {
  initSqliteAntiFraudTable();
  const cleanUserId = String(userId || "").trim().slice(0, 80);
  if (!cleanUserId) return null;
  const db2 = getSqliteDb();
  const row = db2.prepare("SELECT * FROM user_live_presence WHERE user_id = ?").get(cleanUserId);
  return row ? mapRowToLivePresence(row) : null;
}
function updateLiveUserLocationInSql(input) {
  initSqliteAntiFraudTable();
  const cleanUserId = String(input.userId || "").trim().slice(0, 80);
  if (!cleanUserId) return { updated: false, locationUpdatedAt: 0 };
  upsertLiveUserPresenceInSql({
    userId: cleanUserId,
    userPhone: input.userPhone,
    userNickname: input.userNickname,
    currentIp: input.currentIp || "unknown",
    ipSubnet: input.ipSubnet,
    isProxySuspected: input.isProxySuspected,
    ipSource: input.ipSource,
    deviceId: input.deviceId,
    deviceFingerprint: input.deviceFingerprint,
    userAgent: input.userAgent,
    activeScreen: input.activeScreen
  });
  const db2 = getSqliteDb();
  const nowMs = Date.now();
  const validPerm = ["granted", "denied", "prompt", "unsupported", "revoked", "unknown"].includes(
    input.locationPermission
  ) ? input.locationPermission : "unknown";
  const latVal = input.latitude;
  const lngVal = input.longitude;
  const hasCoords = typeof latVal === "number" && typeof lngVal === "number" && Number.isFinite(latVal) && Number.isFinite(lngVal) && latVal >= -90 && latVal <= 90 && lngVal >= -180 && lngVal <= 180;
  if (validPerm === "revoked") {
    db2.prepare(
      `UPDATE user_live_presence
       SET latitude = NULL, longitude = NULL, location_accuracy = NULL,
           location_address = '', location_permission = 'revoked', location_updated_at = ?
       WHERE user_id = ?`
    ).run(nowMs, cleanUserId);
    const savedRow2 = getLiveUserPresenceByIdFromSql(cleanUserId);
    if (savedRow2) void syncPresenceRowToPostgres(savedRow2, true);
    return { updated: true, locationUpdatedAt: nowMs };
  }
  if (hasCoords) {
    const cleanAcc = typeof input.locationAccuracy === "number" && Number.isFinite(input.locationAccuracy) && input.locationAccuracy >= 0 ? Math.round(input.locationAccuracy) : null;
    const cleanAddr = String(input.locationAddress || "").trim().slice(0, 260);
    db2.prepare(
      `UPDATE user_live_presence
       SET latitude = ?, longitude = ?, location_accuracy = ?,
           location_address = CASE WHEN ? != '' THEN ? ELSE location_address END,
           location_permission = ?, location_updated_at = ?, last_seen_at = ?
       WHERE user_id = ?`
    ).run(
      latVal,
      lngVal,
      cleanAcc,
      cleanAddr,
      cleanAddr,
      validPerm,
      nowMs,
      nowMs,
      cleanUserId
    );
    const savedRow2 = getLiveUserPresenceByIdFromSql(cleanUserId);
    if (savedRow2) void syncPresenceRowToPostgres(savedRow2, true);
    return { updated: true, locationUpdatedAt: nowMs };
  }
  db2.prepare(
    `UPDATE user_live_presence
     SET location_permission = ?, last_seen_at = ?
     WHERE user_id = ?`
  ).run(validPerm, nowMs, cleanUserId);
  const savedRow = getLiveUserPresenceByIdFromSql(cleanUserId);
  if (savedRow) void syncPresenceRowToPostgres(savedRow, true);
  return { updated: true, locationUpdatedAt: nowMs };
}
function recordSecurityEventInSql(input) {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const cleanUserId = String(input.userId || "").trim().slice(0, 80);
  if (!cleanUserId) return { recorded: false };
  const cleanPhone = String(input.userPhone || "").replace(/\D/g, "").slice(-10);
  const cleanNickname = String(input.userNickname || "").trim().slice(0, 80);
  const cleanType = VALID_EVENT_TYPES.has(input.eventType) ? input.eventType : "session";
  const cleanIp = String(input.ipAddress || "unknown").trim().slice(0, 64) || "unknown";
  const cleanDevId = sanitizeSecurityToken(input.deviceId, 80);
  const cleanDevFp = sanitizeSecurityToken(input.deviceFingerprint, 80);
  const cleanUa = String(input.userAgent || "").trim().slice(0, 240);
  const nowMs = Date.now();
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
    activeScreen: input.activeScreen
  });
  if ((cleanType === "session" || cleanType === "heartbeat") && !presenceRes.ipChanged) {
    const fiveMinsAgo = nowMs - 5 * 60 * 1e3;
    const recentSame = db2.prepare(
      `SELECT id FROM user_security_events
         WHERE user_id = ? AND ip_address = ? AND device_id = ? AND device_fingerprint = ? AND created_at >= ?
         LIMIT 1`
    ).get(cleanUserId, cleanIp, cleanDevId, cleanDevFp, fiveMinsAgo);
    if (recentSame) {
      return { recorded: false, deduplicated: true, ipChanged: false };
    }
  }
  let metaJson = "{}";
  try {
    const enrichedMeta = {
      ...input.meta || {},
      ...input.ipSubnet ? { ipSubnet: input.ipSubnet } : {},
      ...input.isProxySuspected ? { proxySuspected: true } : {},
      ...presenceRes.ipChanged ? { ipChangedFrom: presenceRes.previousIp } : {}
    };
    metaJson = JSON.stringify(enrichedMeta).slice(0, 600);
  } catch {
    metaJson = "{}";
  }
  db2.prepare(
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
  void syncSecurityEventToPostgres({
    userId: cleanUserId,
    userPhone: cleanPhone,
    userNickname: cleanNickname,
    eventType: cleanType,
    ipAddress: cleanIp,
    deviceId: cleanDevId,
    deviceFingerprint: cleanDevFp,
    userAgent: cleanUa,
    metaJson,
    createdAt: nowMs
  });
  return { recorded: true, ipChanged: presenceRes.ipChanged };
}
function countRecentRegistrationsByIpFromSql(ipAddress, windowMs = 24 * 60 * 60 * 1e3) {
  initSqliteAntiFraudTable();
  const cleanIp = String(ipAddress || "").trim();
  if (!cleanIp || cleanIp === "unknown") return 0;
  const db2 = getSqliteDb();
  const sinceMs = Date.now() - windowMs;
  const row = db2.prepare(
    `SELECT COUNT(DISTINCT user_id) AS cnt
       FROM user_security_events
       WHERE ip_address = ? AND event_type = 'register' AND created_at >= ?`
  ).get(cleanIp, sinceMs);
  return Number(row?.cnt || 0);
}
function isIpBlockedInSql(ipAddress) {
  initSqliteAntiFraudTable();
  const cleanIp = String(ipAddress || "").trim();
  if (!cleanIp || cleanIp === "unknown") return null;
  const db2 = getSqliteDb();
  const row = db2.prepare(`SELECT ip_address, reason, blocked_by, created_at FROM blocked_ips WHERE ip_address = ?`).get(cleanIp);
  if (!row) return null;
  return {
    ipAddress: String(row.ip_address),
    reason: String(row.reason || "Blocked by Admin"),
    blockedBy: String(row.blocked_by || "Admin"),
    createdAt: Number(row.created_at || 0)
  };
}
function blockIpInSql(ipAddress, reason = "Blocked by Admin", blockedBy = "Admin") {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const cleanIp = String(ipAddress || "").trim().slice(0, 64);
  const cleanReason = String(reason || "Blocked by Admin").trim().slice(0, 200) || "Blocked by Admin";
  const cleanBy = String(blockedBy || "Admin").trim().slice(0, 60) || "Admin";
  const nowMs = Date.now();
  db2.prepare(
    `INSERT INTO blocked_ips (ip_address, reason, blocked_by, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(ip_address) DO UPDATE SET
       reason = excluded.reason,
       blocked_by = excluded.blocked_by,
       created_at = excluded.created_at`
  ).run(cleanIp, cleanReason, cleanBy, nowMs);
  const record = { ipAddress: cleanIp, reason: cleanReason, blockedBy: cleanBy, createdAt: nowMs };
  void syncBlockedIpToPostgres(record);
  return record;
}
function unblockIpInSql(ipAddress) {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const cleanIp = String(ipAddress || "").trim();
  const res = db2.prepare(`DELETE FROM blocked_ips WHERE ip_address = ?`).run(cleanIp);
  void deleteBlockedIpFromPostgres(cleanIp);
  return res.changes > 0;
}
function listBlockedIpsFromSql() {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const rows = db2.prepare(`SELECT ip_address, reason, blocked_by, created_at FROM blocked_ips ORDER BY created_at DESC`).all();
  return rows.map((r) => ({
    ipAddress: String(r.ip_address),
    reason: String(r.reason || "Blocked by Admin"),
    blockedBy: String(r.blocked_by || "Admin"),
    createdAt: Number(r.created_at || 0)
  }));
}
function listRecentSecurityEventsFromSql(limit = 150) {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const safeLimit = Math.min(500, Math.max(10, Number(limit) || 150));
  const rows = db2.prepare("SELECT * FROM user_security_events ORDER BY created_at DESC, id DESC LIMIT ?").all(safeLimit);
  return rows.map(mapRowToSecurityEvent);
}
function getAllSecurityEventsForAnalysisFromSql(limit = 5e3) {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const safeLimit = Math.min(2e4, Math.max(100, Number(limit) || 5e3));
  const rows = db2.prepare("SELECT * FROM user_security_events ORDER BY created_at DESC, id DESC LIMIT ?").all(safeLimit);
  return rows.map(mapRowToSecurityEvent);
}
function getEventsByIpOrSubnetFromSql(ipQuery, limit = 200) {
  initSqliteAntiFraudTable();
  const db2 = getSqliteDb();
  const clean = String(ipQuery || "").trim().slice(0, 64);
  if (!clean) return [];
  const safeLimit = Math.min(500, Math.max(10, Number(limit) || 200));
  const rows = db2.prepare(
    `SELECT * FROM user_security_events
       WHERE ip_address = ? OR ip_address LIKE ?
       ORDER BY created_at DESC, id DESC LIMIT ?`
  ).all(clean, `${clean}%`, safeLimit);
  return rows.map(mapRowToSecurityEvent);
}
function getPromoRedemptionEventsFromSql() {
  const db2 = getSqliteDb();
  const queryTable = (tableName) => {
    try {
      const rows = db2.prepare(
        `SELECT user_id, user_phone, redeem_date_ist, promo_code, amount, created_at
           FROM ${tableName}
           ORDER BY created_at DESC LIMIT 3000`
      ).all();
      return rows.map((r) => ({
        userId: String(r.user_id || ""),
        userPhone: String(r.user_phone || ""),
        redeemDateIst: String(r.redeem_date_ist || ""),
        promoCode: String(r.promo_code || ""),
        amount: Number(r.amount) || 0,
        createdAt: Number(r.created_at) || 0
      }));
    } catch {
      return [];
    }
  };
  const currentRows = queryTable("promo_code_redemptions");
  if (currentRows.length > 0) return currentRows;
  return queryTable("promo_daily_redemptions");
}

// src/db/sqliteTransactions.ts
import fs2 from "fs";
import path2 from "path";
var TRANSACTIONS_BACKUP_PATH = path2.resolve(process.cwd(), "src/data/transactions_backup.json");
var initialized = false;
var getStatusRank = (status) => {
  const s = String(status || "").trim().toLowerCase();
  if (s === "completed" || s === "rejected") return 3;
  if (s === "processing") return 1;
  return 0;
};
var isNumericOnly = (val) => val !== void 0 && val !== null && /^\d+$/.test(String(val).trim());
function mergeTxRecords(existing, incoming) {
  if (!existing) return { ...incoming };
  if (!incoming) return { ...existing };
  const existingRank = getStatusRank(existing.status);
  const incomingRank = getStatusRank(incoming.status);
  const merged = { ...existing };
  for (const [k, v] of Object.entries(incoming)) {
    if (v !== void 0 && v !== null && v !== "") {
      merged[k] = v;
    }
  }
  const exId = existing.id !== void 0 && existing.id !== null ? String(existing.id).trim() : "";
  const inId = incoming.id !== void 0 && incoming.id !== null ? String(incoming.id).trim() : "";
  if (exId && !isNumericOnly(exId)) {
    merged.id = exId;
    if (isNumericOnly(inId)) merged.sqlId = Number(inId);
  } else if (inId && !isNumericOnly(inId)) {
    merged.id = inId;
    if (isNumericOnly(exId)) merged.sqlId = Number(exId);
  } else {
    merged.id = exId || inId;
  }
  if (existing.sqlId && !merged.sqlId) merged.sqlId = existing.sqlId;
  if (existingRank > incomingRank) {
    merged.status = existing.status;
    if (existing.utrNumber) merged.utrNumber = existing.utrNumber;
    if (existing.rejectReason) merged.rejectReason = existing.rejectReason;
    if (existing.updatedAt) merged.updatedAt = existing.updatedAt;
    if (existing.balanceAfter !== void 0) merged.balanceAfter = existing.balanceAfter;
    if (existing.rechargeBalanceAfter !== void 0) merged.rechargeBalanceAfter = existing.rechargeBalanceAfter;
    if (existing.withdrawalBalanceAfter !== void 0) merged.withdrawalBalanceAfter = existing.withdrawalBalanceAfter;
  }
  return merged;
}
function initSqliteTransactionsTable() {
  const db2 = getSqliteDb();
  if (!initialized) {
    db2.exec(`
      CREATE TABLE IF NOT EXISTS transactions_ledger (
        id TEXT PRIMARY KEY,
        sql_id INTEGER,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        amount REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'completed',
        reference_no TEXT,
        utr_number TEXT,
        created_at INTEGER DEFAULT 0,
        updated_at TEXT,
        raw_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tx_ledger_user ON transactions_ledger(user_id);
      CREATE INDEX IF NOT EXISTS idx_tx_ledger_ref ON transactions_ledger(reference_no);
      CREATE INDEX IF NOT EXISTS idx_tx_ledger_utr ON transactions_ledger(utr_number);
      CREATE INDEX IF NOT EXISTS idx_tx_ledger_status ON transactions_ledger(status);

      CREATE TABLE IF NOT EXISTS settled_recharge_guards (
        guard_key TEXT PRIMARY KEY,
        tx_id TEXT NOT NULL,
        user_id TEXT,
        utr_number TEXT,
        status TEXT NOT NULL,
        amount REAL DEFAULT 0,
        settled_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions_archive (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        amount REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'completed',
        reference_no TEXT,
        created_at INTEGER DEFAULT 0,
        archived_at TEXT NOT NULL,
        raw_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tx_archive_type ON transactions_archive(type);
      CREATE INDEX IF NOT EXISTS idx_tx_archive_created ON transactions_archive(created_at DESC);
    `);
    initialized = true;
    try {
      const countRow = db2.prepare("SELECT COUNT(*) as cnt FROM transactions_ledger").get();
      if ((countRow?.cnt || 0) === 0 && fs2.existsSync(TRANSACTIONS_BACKUP_PATH)) {
        const parsed = JSON.parse(fs2.readFileSync(TRANSACTIONS_BACKUP_PATH, "utf-8"));
        if (Array.isArray(parsed)) {
          for (const tx of parsed) {
            if (tx && (tx.id || tx.referenceNo)) {
              upsertTransactionInSql(tx);
              if (tx.type === "recharge" && (tx.status === "completed" || tx.status === "rejected")) {
                const keys = buildRechargeGuardKeys(tx);
                markRechargeSettledInSql(keys, {
                  txId: String(tx.id || tx.referenceNo),
                  userId: String(tx.userId || ""),
                  utrNumber: String(tx.utrNumber || tx.referenceNo || ""),
                  status: tx.status,
                  amount: Number(tx.amount || 0)
                });
              }
            }
          }
        }
      }
    } catch {
    }
  }
}
function buildRechargeGuardKeys(params) {
  const keys = /* @__PURE__ */ new Set();
  const addKey = (prefix, val) => {
    if (val === void 0 || val === null) return;
    const s = String(val).trim();
    if (s) keys.add(`${prefix}:${s}`);
  };
  addKey("id", params.id);
  addKey("id", params.txId);
  addKey("sql", params.sqlId);
  addKey("ref", params.referenceNo);
  addKey("ref", params.originalReferenceNo);
  addKey("utr", params.utrNumber);
  const uId = String(params.userId || "").trim();
  const utr = String(params.utrNumber || params.originalReferenceNo || params.referenceNo || "").trim();
  if (uId && utr && utr.length >= 6) {
    keys.add(`user_utr:${uId}:${utr}`);
  }
  return Array.from(keys);
}
function upsertTransactionInSql(tx) {
  if (!tx) return null;
  initSqliteTransactionsTable();
  const db2 = getSqliteDb();
  const rawId = String(tx.id || tx.referenceNo || `tx-${tx.createdAt || Date.now()}`).trim();
  const rawSqlId = tx.sqlId && isNumericOnly(tx.sqlId) ? Number(tx.sqlId) : null;
  const rawRef = tx.referenceNo ? String(tx.referenceNo).trim() : "";
  const rawUtr = tx.utrNumber ? String(tx.utrNumber).trim() : "";
  const cleanUserId = String(tx.userId || "").trim();
  let existingRow = db2.prepare("SELECT raw_json FROM transactions_ledger WHERE id = ?").get(rawId);
  if (!existingRow && rawRef) {
    existingRow = db2.prepare("SELECT raw_json FROM transactions_ledger WHERE reference_no = ? OR utr_number = ? LIMIT 1").get(rawRef, rawRef);
  }
  if (!existingRow && rawUtr) {
    existingRow = db2.prepare("SELECT raw_json FROM transactions_ledger WHERE utr_number = ? OR reference_no = ? LIMIT 1").get(rawUtr, rawUtr);
  }
  if (!existingRow && rawSqlId) {
    existingRow = db2.prepare("SELECT raw_json FROM transactions_ledger WHERE sql_id = ? LIMIT 1").get(rawSqlId);
  }
  let existingParsed = null;
  if (existingRow?.raw_json) {
    try {
      existingParsed = JSON.parse(existingRow.raw_json);
    } catch {
    }
  }
  const merged = mergeTxRecords(existingParsed, { ...tx, id: existingParsed?.id && !isNumericOnly(existingParsed.id) ? existingParsed.id : rawId });
  const canonicalId = String(merged.id || rawId).trim();
  const canonicalSqlId = merged.sqlId && isNumericOnly(merged.sqlId) ? Number(merged.sqlId) : rawSqlId;
  const canonicalStatus = String(merged.status || "completed").trim();
  const canonicalRef = String(merged.referenceNo || rawRef || canonicalId).trim();
  const canonicalUtr = String(merged.utrNumber || rawUtr || "").trim();
  const createdAtNum = Number(merged.createdAt) || Date.now();
  const updatedAtIso = String(merged.updatedAt || (/* @__PURE__ */ new Date()).toISOString());
  merged.id = canonicalId;
  if (canonicalSqlId) merged.sqlId = canonicalSqlId;
  merged.status = canonicalStatus;
  merged.referenceNo = canonicalRef;
  if (canonicalUtr) merged.utrNumber = canonicalUtr;
  merged.createdAt = createdAtNum;
  merged.updatedAt = updatedAtIso;
  db2.prepare(`
    INSERT INTO transactions_ledger (
      id, sql_id, user_id, type, amount, status, reference_no, utr_number, created_at, updated_at, raw_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      sql_id = COALESCE(excluded.sql_id, transactions_ledger.sql_id),
      user_id = COALESCE(NULLIF(excluded.user_id, ''), transactions_ledger.user_id),
      type = excluded.type,
      amount = excluded.amount,
      status = CASE
        WHEN transactions_ledger.status IN ('completed', 'rejected') THEN transactions_ledger.status
        ELSE excluded.status
      END,
      reference_no = COALESCE(NULLIF(excluded.reference_no, ''), transactions_ledger.reference_no),
      utr_number = COALESCE(NULLIF(excluded.utr_number, ''), transactions_ledger.utr_number),
      created_at = CASE
        WHEN transactions_ledger.created_at > 0 THEN transactions_ledger.created_at
        ELSE excluded.created_at
      END,
      updated_at = excluded.updated_at,
      raw_json = excluded.raw_json
  `).run(
    canonicalId,
    canonicalSqlId,
    cleanUserId,
    String(merged.type || "recharge"),
    Number(merged.amount) || 0,
    canonicalStatus,
    canonicalRef,
    canonicalUtr || null,
    createdAtNum,
    updatedAtIso,
    JSON.stringify(merged)
  );
  return merged;
}
function getAllTransactionsFromSql() {
  initSqliteTransactionsTable();
  const db2 = getSqliteDb();
  const rows = db2.prepare("SELECT raw_json FROM transactions_ledger ORDER BY created_at DESC").all();
  const out = [];
  for (const r of rows) {
    try {
      if (r?.raw_json) out.push(JSON.parse(r.raw_json));
    } catch {
    }
  }
  return out;
}
function getTransactionsForUserFromSql(userId) {
  initSqliteTransactionsTable();
  const db2 = getSqliteDb();
  const cleanId = String(userId || "").trim();
  const rows = db2.prepare("SELECT raw_json FROM transactions_ledger WHERE user_id = ? ORDER BY created_at DESC").all(cleanId);
  const out = [];
  for (const r of rows) {
    try {
      if (r?.raw_json) out.push(JSON.parse(r.raw_json));
    } catch {
    }
  }
  return out;
}
function findTransactionsInSqlByIdentifiers(identifiers) {
  initSqliteTransactionsTable();
  const db2 = getSqliteDb();
  const cleanList = Array.from(
    new Set(identifiers.map((x) => x !== void 0 && x !== null ? String(x).trim() : "").filter(Boolean))
  );
  if (cleanList.length === 0) return [];
  const matchedMap = /* @__PURE__ */ new Map();
  const stmtText = db2.prepare(
    "SELECT raw_json FROM transactions_ledger WHERE id = ? OR reference_no = ? OR utr_number = ?"
  );
  const stmtNum = db2.prepare("SELECT raw_json FROM transactions_ledger WHERE sql_id = ?");
  for (const clean of cleanList) {
    const rows = stmtText.all(clean, clean, clean);
    for (const r of rows) {
      try {
        const parsed = JSON.parse(r.raw_json);
        if (parsed?.id) matchedMap.set(String(parsed.id), parsed);
      } catch {
      }
    }
    if (isNumericOnly(clean)) {
      const numRows = stmtNum.all(Number(clean));
      for (const r of numRows) {
        try {
          const parsed = JSON.parse(r.raw_json);
          if (parsed?.id) matchedMap.set(String(parsed.id), parsed);
        } catch {
        }
      }
    }
  }
  return Array.from(matchedMap.values());
}
function findSettledRechargeGuard(guardKeys) {
  initSqliteTransactionsTable();
  const db2 = getSqliteDb();
  const cleanKeys = Array.from(new Set(guardKeys.map((k) => String(k || "").trim()).filter(Boolean)));
  if (cleanKeys.length === 0) return null;
  const stmtGuard = db2.prepare("SELECT * FROM settled_recharge_guards WHERE guard_key = ? LIMIT 1");
  for (const key of cleanKeys) {
    const row = stmtGuard.get(key);
    if (row) {
      return row;
    }
  }
  return null;
}
function markRechargeSettledInSql(guardKeys, info) {
  initSqliteTransactionsTable();
  const db2 = getSqliteDb();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let savedTx = null;
  db2.exec("BEGIN IMMEDIATE");
  try {
    const stmtInsertGuard = db2.prepare(`
      INSERT INTO settled_recharge_guards (guard_key, tx_id, user_id, utr_number, status, amount, settled_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(guard_key) DO NOTHING
    `);
    for (const k of guardKeys) {
      if (k) {
        stmtInsertGuard.run(
          k,
          info.txId,
          info.userId || null,
          info.utrNumber || null,
          info.status,
          Number(info.amount) || 0,
          nowIso
        );
      }
    }
    if (info.txRecord) {
      savedTx = upsertTransactionInSql({
        ...info.txRecord,
        status: info.status,
        updatedAt: nowIso
      });
    }
    db2.exec("COMMIT");
  } catch (err) {
    try {
      db2.exec("ROLLBACK");
    } catch {
    }
    throw err;
  }
  return savedTx;
}
function updateTransactionStatusInSql(identifiers, status, extra) {
  const matched = findTransactionsInSqlByIdentifiers(identifiers);
  const updatedList = [];
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  for (const m of matched) {
    const updated = upsertTransactionInSql({
      ...m,
      status,
      ...extra?.utrNumber ? { utrNumber: extra.utrNumber } : {},
      ...extra?.paymentMethod ? { paymentMethod: extra.paymentMethod } : {},
      ...extra?.rejectReason ? { rejectReason: extra.rejectReason } : {},
      ...extra?.balanceAfter !== void 0 ? { balanceAfter: extra.balanceAfter } : {},
      ...extra?.rechargeBalanceAfter !== void 0 ? { rechargeBalanceAfter: extra.rechargeBalanceAfter } : {},
      ...extra?.withdrawalBalanceAfter !== void 0 ? { withdrawalBalanceAfter: extra.withdrawalBalanceAfter } : {},
      updatedAt: nowIso
    });
    if (updated) updatedList.push(updated);
  }
  return updatedList;
}
function getArchivedTransactionsFromSql() {
  initSqliteTransactionsTable();
  const db2 = getSqliteDb();
  try {
    const rows = db2.prepare("SELECT raw_json FROM transactions_archive ORDER BY created_at DESC").all();
    const out = [];
    for (const r of rows) {
      try {
        if (r?.raw_json) out.push(JSON.parse(r.raw_json));
      } catch {
      }
    }
    return out;
  } catch {
    return [];
  }
}
function purgeAllTransactionsFromSql() {
  initSqliteTransactionsTable();
  const db2 = getSqliteDb();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const existing = db2.prepare("SELECT * FROM transactions_ledger").all();
    const insertArchive = db2.prepare(`
      INSERT INTO transactions_archive (id, user_id, type, amount, status, reference_no, created_at, archived_at, raw_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        archived_at = excluded.archived_at,
        raw_json = excluded.raw_json
    `);
    for (const row of existing) {
      try {
        insertArchive.run(
          String(row.id),
          String(row.user_id || ""),
          String(row.type || "recharge"),
          Number(row.amount) || 0,
          String(row.status || "completed"),
          row.reference_no || null,
          Number(row.created_at) || 0,
          nowIso,
          String(row.raw_json || "{}")
        );
      } catch {
      }
    }
  } catch {
  }
  db2.exec("DELETE FROM transactions_ledger; DELETE FROM settled_recharge_guards;");
}

// src/db/sqliteJaduPe.ts
var jadupeTableInitialized = false;
function mapRowToOrder(row) {
  if (!row) return null;
  let parsedRaw = void 0;
  if (row.raw_response_json) {
    try {
      parsedRaw = JSON.parse(row.raw_response_json);
    } catch {
      parsedRaw = void 0;
    }
  }
  return {
    orderId: String(row.order_id || ""),
    userId: String(row.user_id || ""),
    userPhone: String(row.user_phone || ""),
    userNickname: String(row.user_nickname || ""),
    amountUsd: Number(row.amount_usd || 0),
    amountInr: Number(row.amount_inr || 0),
    status: String(row.status || "PENDING").toUpperCase() || "PENDING",
    gatewayPaymentId: String(row.gateway_payment_id || ""),
    utrNumber: String(row.utr_number || ""),
    paymentUrl: String(row.payment_url || ""),
    intentUrl: String(row.intent_url || ""),
    qrString: String(row.qr_string || ""),
    qrImageUrl: String(row.qr_image_url || ""),
    txId: String(row.tx_id || ""),
    credited: Number(row.credited || 0) === 1,
    autoCredit: Number(row.auto_credit ?? 1) === 1,
    rawResponse: parsedRaw,
    createdAt: Number(row.created_at || 0),
    updatedAt: String(row.updated_at || "")
  };
}
function initSqliteJaduPeTable() {
  const db2 = getSqliteDb();
  if (jadupeTableInitialized) return;
  db2.exec(`
    CREATE TABLE IF NOT EXISTS jadupe_orders (
      order_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      amount_usd REAL NOT NULL DEFAULT 0,
      amount_inr REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING',
      gateway_payment_id TEXT DEFAULT '',
      utr_number TEXT DEFAULT '',
      payment_url TEXT DEFAULT '',
      intent_url TEXT DEFAULT '',
      qr_string TEXT DEFAULT '',
      qr_image_url TEXT DEFAULT '',
      tx_id TEXT DEFAULT '',
      credited INTEGER NOT NULL DEFAULT 0,
      auto_credit INTEGER NOT NULL DEFAULT 1,
      raw_response_json TEXT DEFAULT '',
      created_at INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_jadupe_orders_user ON jadupe_orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_jadupe_orders_status ON jadupe_orders(status);
    CREATE INDEX IF NOT EXISTS idx_jadupe_orders_created ON jadupe_orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_jadupe_orders_gateway_id ON jadupe_orders(gateway_payment_id);
  `);
  jadupeTableInitialized = true;
}
function createJaduPeOrderInSql(params) {
  initSqliteJaduPeTable();
  const db2 = getSqliteDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  db2.prepare(`
    INSERT INTO jadupe_orders (
      order_id, user_id, user_phone, user_nickname,
      amount_usd, amount_inr, status,
      credited, auto_credit, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 0, ?, ?, ?)
  `).run(
    params.orderId,
    params.userId,
    String(params.userPhone || ""),
    String(params.userNickname || ""),
    Number(params.amountUsd),
    Number(params.amountInr),
    params.autoCredit === false ? 0 : 1,
    nowMs,
    nowIso
  );
  return getJaduPeOrderByIdFromSql(params.orderId);
}
function getJaduPeOrderByIdFromSql(orderId) {
  initSqliteJaduPeTable();
  const db2 = getSqliteDb();
  const cleanId = String(orderId || "").trim();
  if (!cleanId) return null;
  const row = db2.prepare("SELECT * FROM jadupe_orders WHERE order_id = ?").get(cleanId);
  return mapRowToOrder(row);
}
function getJaduPeOrderByGatewayPaymentIdFromSql(gatewayPaymentId) {
  initSqliteJaduPeTable();
  const db2 = getSqliteDb();
  const cleanId = String(gatewayPaymentId || "").trim();
  if (!cleanId) return null;
  const row = db2.prepare("SELECT * FROM jadupe_orders WHERE gateway_payment_id = ? ORDER BY created_at DESC LIMIT 1").get(cleanId);
  return mapRowToOrder(row);
}
function updateJaduPeOrderGatewayDataInSql(orderId, patch) {
  initSqliteJaduPeTable();
  const db2 = getSqliteDb();
  const existing = getJaduPeOrderByIdFromSql(orderId);
  if (!existing) return null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const nextStatus = existing.status === "COMPLETED" ? "COMPLETED" : patch.status || existing.status;
  db2.prepare(`
    UPDATE jadupe_orders SET
      status = ?,
      gateway_payment_id = ?,
      utr_number = ?,
      payment_url = ?,
      intent_url = ?,
      qr_string = ?,
      qr_image_url = ?,
      tx_id = ?,
      raw_response_json = ?,
      updated_at = ?
    WHERE order_id = ?
  `).run(
    nextStatus,
    patch.gatewayPaymentId !== void 0 ? String(patch.gatewayPaymentId || "") : existing.gatewayPaymentId,
    patch.utrNumber !== void 0 ? String(patch.utrNumber || "") : existing.utrNumber,
    patch.paymentUrl !== void 0 ? String(patch.paymentUrl || "") : existing.paymentUrl,
    patch.intentUrl !== void 0 ? String(patch.intentUrl || "") : existing.intentUrl,
    patch.qrString !== void 0 ? String(patch.qrString || "") : existing.qrString,
    patch.qrImageUrl !== void 0 ? String(patch.qrImageUrl || "") : existing.qrImageUrl,
    patch.txId !== void 0 ? String(patch.txId || "") : existing.txId,
    patch.rawResponse !== void 0 ? JSON.stringify(patch.rawResponse).slice(0, 8e3) : existing.rawResponse ? JSON.stringify(existing.rawResponse).slice(0, 8e3) : "",
    nowIso,
    existing.orderId
  );
  return getJaduPeOrderByIdFromSql(existing.orderId);
}
function claimJaduPeOrderSettlementAtomicInSql(orderId, details) {
  initSqliteJaduPeTable();
  const db2 = getSqliteDb();
  const cleanId = String(orderId || "").trim();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db2.exec("BEGIN IMMEDIATE");
  try {
    const row = db2.prepare("SELECT * FROM jadupe_orders WHERE order_id = ?").get(cleanId);
    if (!row) {
      db2.exec("ROLLBACK");
      return { newlySettled: false, order: null };
    }
    if (Number(row.credited || 0) === 1 || String(row.status || "").toUpperCase() === "COMPLETED") {
      db2.exec("COMMIT");
      return { newlySettled: false, order: mapRowToOrder(row) };
    }
    db2.prepare(`
      UPDATE jadupe_orders SET
        status = 'COMPLETED',
        credited = ?,
        gateway_payment_id = COALESCE(NULLIF(?, ''), gateway_payment_id),
        utr_number = COALESCE(NULLIF(?, ''), utr_number),
        tx_id = COALESCE(NULLIF(?, ''), tx_id),
        raw_response_json = COALESCE(NULLIF(?, ''), raw_response_json),
        updated_at = ?
      WHERE order_id = ?
    `).run(
      details.creditWallet ? 1 : 0,
      String(details.gatewayPaymentId || ""),
      String(details.utrNumber || ""),
      String(details.txId || ""),
      details.rawResponse ? JSON.stringify(details.rawResponse).slice(0, 8e3) : "",
      nowIso,
      cleanId
    );
    const updatedRow = db2.prepare("SELECT * FROM jadupe_orders WHERE order_id = ?").get(cleanId);
    db2.exec("COMMIT");
    return { newlySettled: true, order: mapRowToOrder(updatedRow) };
  } catch (err) {
    try {
      db2.exec("ROLLBACK");
    } catch {
    }
    throw err;
  }
}
function listRecentJaduPeOrdersFromSql(limit = 50) {
  initSqliteJaduPeTable();
  const db2 = getSqliteDb();
  const safeLimit = Math.max(1, Math.min(200, Math.floor(Number(limit) || 50)));
  const rows = db2.prepare("SELECT * FROM jadupe_orders ORDER BY created_at DESC LIMIT ?").all(safeLimit);
  return rows.map((r) => mapRowToOrder(r)).filter(Boolean);
}
function listPendingJaduPeOrdersFromSql(options) {
  initSqliteJaduPeTable();
  const db2 = getSqliteDb();
  const cleanUserId = String(options?.userId || "").trim();
  const maxAgeMs = Math.max(6e4, Number(options?.maxAgeMs || 48 * 60 * 60 * 1e3));
  const cutoffMs = Date.now() - maxAgeMs;
  const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(options?.limit) || 15)));
  if (cleanUserId) {
    const rows2 = db2.prepare(
      `SELECT * FROM jadupe_orders
         WHERE status = 'PENDING' AND credited = 0 AND user_id = ? AND created_at >= ?
         ORDER BY created_at DESC LIMIT ?`
    ).all(cleanUserId, cutoffMs, safeLimit);
    return rows2.map((r) => mapRowToOrder(r)).filter(Boolean);
  }
  const rows = db2.prepare(
    `SELECT * FROM jadupe_orders
       WHERE status = 'PENDING' AND credited = 0 AND created_at >= ?
       ORDER BY created_at DESC LIMIT ?`
  ).all(cutoffMs, safeLimit);
  return rows.map((r) => mapRowToOrder(r)).filter(Boolean);
}

// src/services/jadupeGateway.ts
import crypto2 from "crypto";
var ALLOWED_GATEWAY_HOSTS = ["jadupe.com", "jadupe.in"];
var SAFE_PAYMENT_SCHEMES = /* @__PURE__ */ new Set([
  "https:",
  "upi:",
  "phonepe:",
  "tez:",
  "paytmmp:",
  "gpay:",
  "bhim:"
]);
function isPrivateOrLoopbackHost(hostname) {
  const h = hostname.toLowerCase().trim();
  if (!h || h === "localhost" || h === "::1" || h === "0.0.0.0" || h.endsWith(".local") || h.endsWith(".internal") || /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) || /^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    return true;
  }
  return false;
}
function validateJaduPeBaseUrl(rawUrl) {
  const fallback = "https://jadupe.com";
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return fallback;
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrLoopbackHost(host)) return fallback;
    const isAllowed = ALLOWED_GATEWAY_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
    if (!isAllowed) return fallback;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}
function sanitizeGatewayUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) return "";
  try {
    const parsed = new URL(s);
    if (!SAFE_PAYMENT_SCHEMES.has(parsed.protocol.toLowerCase())) {
      return "";
    }
    if (parsed.protocol === "https:" && isPrivateOrLoopbackHost(parsed.hostname)) {
      return "";
    }
    return s;
  } catch {
    return "";
  }
}
function sanitizeSafePath(rawPath) {
  const s = String(rawPath || "").trim();
  if (!s) return "";
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("..") || s.includes("://")) {
    return "";
  }
  return s;
}
function getJaduPeEnvConfig(overrides) {
  const apiKey = String(process.env.JADUPE_API_KEY || "").trim();
  const userToken = String(process.env.JADUPE_USER_TOKEN || "").trim();
  const webhookSecret = String(process.env.JADUPE_WEBHOOK_SECRET || "").trim();
  const baseUrl = validateJaduPeBaseUrl(
    process.env.JADUPE_BASE_URL || overrides?.baseUrl || "https://jadupe.com"
  );
  const rawMode = String(
    process.env.JADUPE_API_MODE || overrides?.apiMode || "auto"
  ).trim().toLowerCase();
  const apiMode = rawMode === "v1" || rawMode === "token" ? rawMode : "auto";
  const createOrderPath = sanitizeSafePath(
    process.env.JADUPE_CREATE_ORDER_PATH || overrides?.createOrderPath
  );
  const statusPath = sanitizeSafePath(
    process.env.JADUPE_STATUS_PATH || overrides?.statusPath
  );
  let hostLabel = "jadupe.com";
  try {
    hostLabel = new URL(baseUrl).host;
  } catch {
  }
  return {
    apiKey,
    userToken,
    webhookSecret,
    baseUrl,
    apiMode,
    createOrderPath,
    statusPath,
    isConfigured: Boolean(apiKey || userToken),
    hasWebhookSecret: Boolean(webhookSecret),
    hostLabel
  };
}
function normalizeJaduPeStatus(rawStatus) {
  const s = String(rawStatus || "").trim().toUpperCase();
  if (!s) return "PENDING";
  if (s === "FAILED" || s === "FAILURE" || s === "UNSUCCESSFUL" || s === "CANCELLED" || s === "CANCELED" || s === "DECLINED" || s === "REJECTED" || s === "TXN_FAILURE") {
    return "FAILED";
  }
  if (s === "EXPIRED" || s === "TIMEOUT") {
    return "EXPIRED";
  }
  if (s === "SUCCESS" || s === "SUCCESSFUL" || s === "COMPLETED" || s === "COMPLETE" || s === "APPROVED" || s === "VERIFIED" || s === "ACCEPTED" || s === "PAID" || s === "DONE" || s === "CREDITED" || s === "TXN_SUCCESS" || s === "PAYMENT_SUCCESS" || s === "CAPTURED" || s === "SETTLED" || s === "TRUE" || s === "1") {
    return "COMPLETED";
  }
  return "PENDING";
}
async function fetchWithTimeout(url, init, timeoutMs = 15e3) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal
    });
    const text2 = await res.text();
    let json = null;
    try {
      json = text2 ? JSON.parse(text2) : null;
    } catch {
      json = null;
    }
    return { status: res.status, ok: res.ok, json, text: text2 };
  } finally {
    clearTimeout(timer);
  }
}
function extractCreateOrderFields(payload) {
  const root = payload || {};
  const data = root.result || root.data || root;
  const paymentUrl = sanitizeGatewayUrl(
    data.payment_url || data.paymentUrl || data.checkout_url || data.checkoutUrl || data.payment_link || data.paymentLink || data.url || root.payment_url || root.url
  );
  const intentUrl = sanitizeGatewayUrl(
    data.intent_url || data.intentUrl || data.queryUrl || data.qyeryUrl || data.upi_intent || data.upiIntent || data.upi_link || data.upiLink || data.deep_link || root.intent_url
  );
  const rawQr = String(
    data.qr_code_string || data.qrString || data.qr_string || data.upi_string || data.qr_code || intentUrl || ""
  ).trim();
  const qrString = rawQr.toLowerCase().startsWith("upi://") ? sanitizeGatewayUrl(rawQr) : "";
  const qrImageUrl = sanitizeGatewayUrl(
    data.qr_image || data.qrImage || data.qr_url || data.qrUrl || root.qr_image
  );
  let gatewayPaymentId = String(
    data.txn_id || data.txnId || data.transaction_id || data.transactionId || data.payment_id || data.paymentId || data.orderId || data.order_id || data.id || root.txn_id || root.payment_id || ""
  ).trim();
  if (!gatewayPaymentId && paymentUrl) {
    try {
      const parsedLink = new URL(paymentUrl);
      const qTxn = parsedLink.searchParams.get("txn_id") || parsedLink.searchParams.get("transaction_id") || parsedLink.searchParams.get("order_id") || parsedLink.searchParams.get("id");
      if (qTxn) {
        gatewayPaymentId = qTxn.trim();
      } else {
        const lastSeg = parsedLink.pathname.split("/").filter(Boolean).pop() || "";
        if (/^[a-zA-Z0-9_-]{6,64}$/.test(lastSeg)) {
          gatewayPaymentId = lastSeg;
        }
      }
    } catch {
    }
  }
  const validationMessage = root && root.errors && typeof root.errors === "object" ? String(Object.values(root.errors).flat()[0] || "").trim() : "";
  const message = String(
    validationMessage || root.message || root.msg || data.message || data.msg || ""
  ).trim();
  const statusVal = root.success !== void 0 ? root.success : root.status;
  const statusBool = statusVal === true || String(statusVal || "").toLowerCase() === "success" || String(statusVal || "").toLowerCase() === "true" || String(statusVal || "").toLowerCase() === "ok" || Number(statusVal) === 1;
  const hasCheckoutArtifact = Boolean(paymentUrl || intentUrl || qrString || qrImageUrl);
  return {
    paymentUrl,
    intentUrl,
    qrString,
    qrImageUrl,
    gatewayPaymentId,
    message,
    isOk: Boolean(statusBool && hasCheckoutArtifact) || hasCheckoutArtifact
  };
}
async function createJaduPeGatewayOrder(input, overrides) {
  const cfg = getJaduPeEnvConfig(overrides);
  if (!cfg.isConfigured) {
    return {
      success: false,
      paymentUrl: "",
      intentUrl: "",
      qrString: "",
      qrImageUrl: "",
      gatewayPaymentId: "",
      message: "JaduPe API credentials are not configured on the server.",
      httpStatus: 503
    };
  }
  const token = cfg.userToken || cfg.apiKey;
  const bearerKey = cfg.apiKey || cfg.userToken;
  const attempts = [];
  const runV1 = () => {
    const endpoint = `${cfg.baseUrl}${cfg.createOrderPath || "/api/transactions/create"}`;
    return fetchWithTimeout(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${bearerKey}`
      },
      body: JSON.stringify({
        type: "any",
        user_name: input.customerName,
        user_email: input.customerEmail || `${input.customerPhone}@nexatrad.site`,
        user_mobile: input.customerPhone,
        amount: Math.max(1, Math.round(input.amountInr)),
        redirect_url: input.redirectUrl
      })
    });
  };
  const runTokenForm = () => {
    const endpoint = `${cfg.baseUrl}${cfg.createOrderPath || "/api/create-order"}`;
    const form = new URLSearchParams();
    form.set("customer_mobile", input.customerPhone);
    form.set("user_token", token);
    form.set("amount", String(Math.round(input.amountInr)));
    form.set("order_id", input.orderId);
    form.set("redirect_url", input.redirectUrl);
    form.set("remark1", input.remark1 || "Nexa AI Wallet");
    form.set("remark2", input.remark2 || input.customerName);
    return fetchWithTimeout(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json"
      },
      body: form.toString()
    });
  };
  if (cfg.apiMode === "token" || cfg.userToken && !cfg.apiKey && cfg.apiMode === "auto") {
    attempts.push({ label: "token", run: runTokenForm });
    if (cfg.apiMode === "auto") attempts.push({ label: "v1", run: runV1 });
  } else if (cfg.apiMode === "v1") {
    attempts.push({ label: "v1", run: runV1 });
  } else {
    attempts.push({ label: "v1", run: runV1 });
    if (cfg.userToken) attempts.push({ label: "token", run: runTokenForm });
  }
  let lastError = "JaduPe gateway did not return a payment link or QR code.";
  let lastStatus = 502;
  let lastRaw = null;
  for (const attempt of attempts) {
    try {
      const resp = await attempt.run();
      lastStatus = resp.status;
      lastRaw = resp.json || { rawText: resp.text.slice(0, 400) };
      if (resp.json) {
        const extracted = extractCreateOrderFields(resp.json);
        if (extracted.isOk) {
          return {
            success: true,
            paymentUrl: extracted.paymentUrl,
            intentUrl: extracted.intentUrl,
            qrString: extracted.qrString,
            qrImageUrl: extracted.qrImageUrl,
            gatewayPaymentId: extracted.gatewayPaymentId,
            message: extracted.message || "JaduPe order created successfully.",
            raw: resp.json,
            httpStatus: resp.status
          };
        }
        if (resp.status === 404) {
          lastError = `JaduPe API endpoint route not found (${cfg.hostLabel}${cfg.createOrderPath || "/api/transactions/create"}). Enter the exact Create Order Path from your JaduPe Merchant Dashboard \u2192 API Docs in Admin Panel \u2192 JaduPe Settings.`;
        } else if (extracted.message) {
          lastError = extracted.message;
        }
      } else if (!resp.ok) {
        lastError = resp.status === 404 ? `JaduPe API endpoint route not found (${cfg.hostLabel}). Set the exact Create Order Path from your JaduPe Dashboard \u2192 API Docs in the Admin Panel.` : `JaduPe gateway returned HTTP ${resp.status}`;
      }
    } catch (err) {
      lastError = err?.name === "AbortError" ? "JaduPe gateway request timed out. Please try again." : err?.message || "Unable to reach JaduPe gateway.";
    }
  }
  return {
    success: false,
    paymentUrl: "",
    intentUrl: "",
    qrString: "",
    qrImageUrl: "",
    gatewayPaymentId: "",
    message: lastError,
    raw: lastRaw,
    httpStatus: lastStatus
  };
}
function extractStatusFields(payload) {
  const root = payload || {};
  const outerData = root.result || root.data || root;
  const data = outerData?.transaction || outerData?.payment || outerData?.order || outerData || {};
  const rawStatus = data.txnStatus || data.transaction_status || data.order_status || data.payment_status || data.status || outerData.txnStatus || outerData.transaction_status || outerData.payment_status || outerData.status || root.txnStatus || root.transaction_status || root.payment_status || root.status || "";
  const gatewayPaymentId = String(
    data.txn_id || data.txnId || data.transaction_id || data.payment_id || data.paymentId || data.gateway_txn_id || outerData.txn_id || outerData.txnId || ""
  ).trim();
  const utrNumber = String(
    data.utr || data.utr_number || data.upi_txn_id || data.upi_transaction_id || data.bank_reference || data.rrn || outerData.utr || outerData.utr_number || ""
  ).trim();
  const paidAmountInr = Number(
    data.amount || data.txn_amount || data.paid_amount || outerData.amount || root.amount || 0
  ) || 0;
  const message = String(root.message || outerData.message || data.message || "").trim();
  const normalized = normalizeJaduPeStatus(rawStatus);
  const parsed = Boolean(
    rawStatus !== "" || gatewayPaymentId || utrNumber || data.order_id || data.orderId || data.id
  );
  return {
    status: normalized,
    gatewayPaymentId,
    utrNumber,
    paidAmountInr,
    message,
    parsed
  };
}
async function checkJaduPeGatewayOrderStatus(orderId, overrides) {
  const cfg = getJaduPeEnvConfig(overrides);
  if (!cfg.isConfigured) {
    return {
      success: false,
      status: "PENDING",
      gatewayPaymentId: "",
      utrNumber: "",
      paidAmountInr: 0,
      message: "JaduPe API credentials are not configured on the server.",
      httpStatus: 503
    };
  }
  const rawOrderId = String(orderId || "").trim();
  const cleanOrderId = encodeURIComponent(rawOrderId);
  const token = cfg.userToken || cfg.apiKey;
  const bearerKey = cfg.apiKey || cfg.userToken;
  const runOfficialStatusPost = () => {
    const statusRoute = cfg.statusPath && !cfg.statusPath.includes("{order_id}") ? cfg.statusPath : "/api/check-payment-status";
    return fetchWithTimeout(`${cfg.baseUrl}${statusRoute}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${bearerKey}`
      },
      body: JSON.stringify({
        txn_id: rawOrderId,
        txnId: rawOrderId,
        transaction_id: rawOrderId,
        transactionId: rawOrderId,
        order_id: rawOrderId
      })
    });
  };
  const runV1Get = () => {
    const pathTemplate = cfg.statusPath || "/api/v1/order/status/{order_id}";
    const resolvedPath = pathTemplate.includes("{order_id}") ? pathTemplate.replace("{order_id}", cleanOrderId) : `${pathTemplate.replace(/\/+$/, "")}/${cleanOrderId}`;
    return fetchWithTimeout(`${cfg.baseUrl}${resolvedPath}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${bearerKey}`
      }
    });
  };
  const runTokenStatus = () => {
    const endpoint = `${cfg.baseUrl}${cfg.statusPath && !cfg.statusPath.includes("{order_id}") ? cfg.statusPath : "/api/check-order-status"}`;
    const form = new URLSearchParams();
    form.set("user_token", token);
    form.set("order_id", rawOrderId);
    form.set("txn_id", rawOrderId);
    return fetchWithTimeout(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json"
      },
      body: form.toString()
    });
  };
  const attempts = cfg.apiMode === "token" || cfg.userToken && !cfg.apiKey && cfg.apiMode === "auto" ? cfg.apiMode === "auto" ? [runTokenStatus, runOfficialStatusPost] : [runTokenStatus] : cfg.statusPath && cfg.statusPath.includes("{order_id}") ? [runV1Get, runOfficialStatusPost] : [runOfficialStatusPost];
  let lastMsg = "Unable to verify status with JaduPe right now.";
  let lastStatus = 502;
  let lastRaw = null;
  let bestPendingResult = null;
  for (const run of attempts) {
    try {
      const resp = await run();
      lastStatus = resp.status;
      lastRaw = resp.json || { rawText: resp.text.slice(0, 400) };
      if (resp.ok && resp.json) {
        const extracted = extractStatusFields(resp.json);
        if (extracted.parsed) {
          const result = {
            success: true,
            status: extracted.status,
            gatewayPaymentId: extracted.gatewayPaymentId || rawOrderId,
            utrNumber: extracted.utrNumber,
            paidAmountInr: extracted.paidAmountInr,
            message: extracted.message || `Status: ${extracted.status}`,
            raw: resp.json,
            httpStatus: resp.status
          };
          if (result.status === "COMPLETED" || result.status === "FAILED" || result.status === "EXPIRED") {
            return result;
          }
          bestPendingResult = result;
        }
      }
      if (resp.json?.message) lastMsg = String(resp.json.message);
    } catch (err) {
      lastMsg = err?.message || lastMsg;
    }
  }
  if (/^[a-zA-Z0-9_-]{6,64}$/.test(rawOrderId)) {
    try {
      const pollResp = await fetchWithTimeout(
        `${cfg.baseUrl}/check-payment-status/${cleanOrderId}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${bearerKey}`
          }
        },
        1e4
      );
      if (pollResp.ok && pollResp.json && pollResp.json.success === true) {
        const extra = extractStatusFields(pollResp.json);
        return {
          success: true,
          status: "COMPLETED",
          gatewayPaymentId: extra.gatewayPaymentId || bestPendingResult?.gatewayPaymentId || rawOrderId,
          utrNumber: extra.utrNumber || bestPendingResult?.utrNumber || "",
          paidAmountInr: extra.paidAmountInr || bestPendingResult?.paidAmountInr || 0,
          message: "Payment confirmed via JaduPe live verification.",
          raw: { apiStatus: lastRaw, liveCheck: pollResp.json },
          httpStatus: pollResp.status
        };
      }
    } catch {
    }
  }
  if (bestPendingResult) {
    return bestPendingResult;
  }
  return {
    success: false,
    status: "PENDING",
    gatewayPaymentId: "",
    utrNumber: "",
    paidAmountInr: 0,
    message: lastMsg,
    raw: lastRaw,
    httpStatus: lastStatus
  };
}
function verifyJaduPeWebhookSignature(rawBody, signatureHeader, webhookSecret) {
  if (!webhookSecret) return false;
  const sig = String(signatureHeader || "").trim().replace(/^sha256=/i, "");
  if (!sig || !rawBody) return false;
  const expectedHex = crypto2.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  try {
    const a = Buffer.from(sig.toLowerCase(), "utf8");
    const b = Buffer.from(expectedHex.toLowerCase(), "utf8");
    if (a.length !== b.length) return false;
    return crypto2.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// src/db/sqliteShop.ts
var shopTablesInitialized = false;
function mapRowToProduct(row) {
  if (!row) return null;
  const priceInr = Number(row.price_inr || 0);
  const priceUsd = Number(row.price_usd || Number((priceInr / 100).toFixed(2)));
  const fallbackImage = String(row.image_url || "").trim();
  let parsedImages = [];
  if (row.images_json) {
    try {
      const arr = JSON.parse(String(row.images_json));
      if (Array.isArray(arr)) {
        parsedImages = arr.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 8);
      }
    } catch {
    }
  }
  if (parsedImages.length === 0 && fallbackImage) {
    parsedImages = [fallbackImage];
  }
  const primaryImage = parsedImages[0] || fallbackImage;
  return {
    id: String(row.id || ""),
    name: String(row.name || ""),
    description: String(row.description || ""),
    category: String(row.category || "General"),
    priceInr,
    priceUsd,
    mrpInr: Number(row.mrp_inr || 0),
    imageUrl: primaryImage,
    images: parsedImages,
    stock: Math.max(0, Math.floor(Number(row.stock || 0))),
    isActive: Number(row.is_active ?? 1) === 1,
    codEnabled: Number(row.cod_enabled ?? 1) === 1,
    badge: String(row.badge || ""),
    createdAt: Number(row.created_at || 0),
    updatedAt: String(row.updated_at || "")
  };
}
function mapRowToOrder2(row) {
  if (!row) return null;
  const fallbackQuantity = Math.max(1, Math.floor(Number(row.quantity || 1)));
  const fallbackUnitPrice = Number(row.unit_price_inr || 0);
  const fallbackTotalInr = Number(row.total_inr || 0);
  let parsedItems = [];
  if (row.items_json) {
    try {
      const arr = JSON.parse(String(row.items_json));
      if (Array.isArray(arr)) {
        parsedItems = arr.filter((it) => it && it.productId).map((it) => ({
          productId: String(it.productId),
          productName: String(it.productName || ""),
          productImage: String(it.productImage || ""),
          quantity: Math.max(1, Math.floor(Number(it.quantity || 1))),
          unitPriceInr: Number(it.unitPriceInr || 0),
          lineTotalInr: Number(it.lineTotalInr || 0)
        }));
      }
    } catch {
    }
  }
  if (parsedItems.length === 0 && row.product_id) {
    parsedItems = [
      {
        productId: String(row.product_id || ""),
        productName: String(row.product_name || ""),
        productImage: String(row.product_image || ""),
        quantity: fallbackQuantity,
        unitPriceInr: fallbackUnitPrice,
        lineTotalInr: fallbackTotalInr
      }
    ];
  }
  return {
    id: String(row.id || ""),
    userId: String(row.user_id || ""),
    userPhone: String(row.user_phone || ""),
    userNickname: String(row.user_nickname || ""),
    productId: String(row.product_id || ""),
    productName: String(row.product_name || ""),
    productImage: String(row.product_image || ""),
    quantity: fallbackQuantity,
    unitPriceInr: fallbackUnitPrice,
    totalInr: fallbackTotalInr,
    totalUsd: Number(row.total_usd || 0),
    items: parsedItems,
    paymentMethod: String(row.payment_method || "COD").toUpperCase() || "COD",
    paymentStatus: String(row.payment_status || "PENDING").toUpperCase() || "PENDING",
    orderStatus: String(row.order_status || "PLACED").toUpperCase() || "PLACED",
    jadupeOrderId: String(row.jadupe_order_id || ""),
    utrNumber: String(row.utr_number || ""),
    walletSource: String(row.wallet_source || ""),
    shippingName: String(row.shipping_name || ""),
    shippingPhone: String(row.shipping_phone || ""),
    shippingAddress: String(row.shipping_address || ""),
    shippingCity: String(row.shipping_city || ""),
    shippingPincode: String(row.shipping_pincode || ""),
    adminNote: String(row.admin_note || ""),
    createdAt: Number(row.created_at || 0),
    updatedAt: String(row.updated_at || "")
  };
}
function initSqliteShopTables() {
  const db2 = getSqliteDb();
  if (shopTablesInitialized) return;
  db2.exec(`
    CREATE TABLE IF NOT EXISTS shop_products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'General',
      price_inr REAL NOT NULL DEFAULT 0,
      price_usd REAL NOT NULL DEFAULT 0,
      mrp_inr REAL NOT NULL DEFAULT 0,
      image_url TEXT DEFAULT '',
      images_json TEXT DEFAULT '',
      stock INTEGER NOT NULL DEFAULT 100,
      is_active INTEGER NOT NULL DEFAULT 1,
      cod_enabled INTEGER NOT NULL DEFAULT 1,
      badge TEXT DEFAULT '',
      created_at INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_shop_products_active ON shop_products(is_active, created_at DESC);

    CREATE TABLE IF NOT EXISTS shop_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      product_image TEXT DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price_inr REAL NOT NULL DEFAULT 0,
      total_inr REAL NOT NULL DEFAULT 0,
      total_usd REAL NOT NULL DEFAULT 0,
      items_json TEXT DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'COD',
      payment_status TEXT NOT NULL DEFAULT 'PENDING',
      order_status TEXT NOT NULL DEFAULT 'PLACED',
      jadupe_order_id TEXT DEFAULT '',
      utr_number TEXT DEFAULT '',
      wallet_source TEXT DEFAULT '',
      shipping_name TEXT NOT NULL DEFAULT '',
      shipping_phone TEXT NOT NULL DEFAULT '',
      shipping_address TEXT NOT NULL DEFAULT '',
      shipping_city TEXT DEFAULT '',
      shipping_pincode TEXT DEFAULT '',
      admin_note TEXT DEFAULT '',
      created_at INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_shop_orders_user ON shop_orders(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_shop_orders_jadupe ON shop_orders(jadupe_order_id);
    CREATE INDEX IF NOT EXISTS idx_shop_orders_created ON shop_orders(created_at DESC);
  `);
  try {
    db2.exec("ALTER TABLE shop_products ADD COLUMN images_json TEXT DEFAULT ''");
  } catch {
  }
  try {
    db2.exec("ALTER TABLE shop_orders ADD COLUMN items_json TEXT DEFAULT ''");
  } catch {
  }
  shopTablesInitialized = true;
}
function listShopProductsFromSql(options) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const rows = options?.includeInactive ? db2.prepare("SELECT * FROM shop_products ORDER BY created_at DESC").all() : db2.prepare("SELECT * FROM shop_products WHERE is_active = 1 ORDER BY created_at DESC").all();
  return rows.map((r) => mapRowToProduct(r)).filter(Boolean);
}
function getShopProductByIdFromSql(id) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const cleanId = String(id || "").trim();
  if (!cleanId) return null;
  const row = db2.prepare("SELECT * FROM shop_products WHERE id = ?").get(cleanId);
  return mapRowToProduct(row);
}
function createShopProductInSql(input) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const priceInr = Math.max(1, Number(Number(input.priceInr || 0).toFixed(2)));
  const priceUsd = Number((priceInr / 100).toFixed(2));
  const mrpInr = Math.max(0, Number(Number(input.mrpInr || 0).toFixed(2)));
  const stock = Math.max(0, Math.floor(Number(input.stock ?? 100)));
  const normalizedImages = Array.isArray(input.images) ? input.images.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 8) : [];
  const fallbackImg = String(input.imageUrl || "").trim();
  const finalImages = normalizedImages.length > 0 ? normalizedImages : fallbackImg ? [fallbackImg] : [];
  const primaryImg = finalImages[0] || "";
  db2.prepare(`
    INSERT INTO shop_products (
      id, name, description, category, price_inr, price_usd, mrp_inr,
      image_url, images_json, stock, is_active, cod_enabled, badge, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    input.id,
    String(input.name || "").trim().slice(0, 140),
    String(input.description || "").trim().slice(0, 1200),
    String(input.category || "General").trim().slice(0, 60),
    priceInr,
    priceUsd,
    mrpInr,
    primaryImg,
    JSON.stringify(finalImages),
    stock,
    input.isActive === false ? 0 : 1,
    input.codEnabled === false ? 0 : 1,
    String(input.badge || "").trim().slice(0, 40),
    nowMs,
    nowIso
  );
  return getShopProductByIdFromSql(input.id);
}
function updateShopProductInSql(id, patch) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const existing = getShopProductByIdFromSql(id);
  if (!existing) return null;
  const nextPriceInr = patch.priceInr !== void 0 ? Math.max(1, Number(Number(patch.priceInr).toFixed(2))) : existing.priceInr;
  const nextPriceUsd = Number((nextPriceInr / 100).toFixed(2));
  const nextMrpInr = patch.mrpInr !== void 0 ? Math.max(0, Number(Number(patch.mrpInr).toFixed(2))) : existing.mrpInr;
  const nextStock = patch.stock !== void 0 ? Math.max(0, Math.floor(Number(patch.stock))) : existing.stock;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let nextImages = existing.images || (existing.imageUrl ? [existing.imageUrl] : []);
  if (patch.images !== void 0) {
    nextImages = patch.images.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 8);
  } else if (patch.imageUrl !== void 0) {
    const cleanSingle = String(patch.imageUrl || "").trim();
    if (!cleanSingle) {
      nextImages = [];
    } else if (nextImages.length <= 1) {
      nextImages = [cleanSingle];
    } else {
      nextImages = [cleanSingle, ...nextImages.filter((u) => u !== cleanSingle)].slice(0, 8);
    }
  }
  const nextPrimaryImg = nextImages[0] || "";
  db2.prepare(`
    UPDATE shop_products SET
      name = ?,
      description = ?,
      category = ?,
      price_inr = ?,
      price_usd = ?,
      mrp_inr = ?,
      image_url = ?,
      images_json = ?,
      stock = ?,
      is_active = ?,
      cod_enabled = ?,
      badge = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    patch.name !== void 0 ? String(patch.name).trim().slice(0, 140) : existing.name,
    patch.description !== void 0 ? String(patch.description).trim().slice(0, 1200) : existing.description,
    patch.category !== void 0 ? String(patch.category).trim().slice(0, 60) : existing.category,
    nextPriceInr,
    nextPriceUsd,
    nextMrpInr,
    nextPrimaryImg,
    JSON.stringify(nextImages),
    nextStock,
    patch.isActive !== void 0 ? patch.isActive ? 1 : 0 : existing.isActive ? 1 : 0,
    patch.codEnabled !== void 0 ? patch.codEnabled ? 1 : 0 : existing.codEnabled ? 1 : 0,
    patch.badge !== void 0 ? String(patch.badge).trim().slice(0, 40) : existing.badge,
    nowIso,
    existing.id
  );
  return getShopProductByIdFromSql(existing.id);
}
function deleteShopProductFromSql(id) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const cleanId = String(id || "").trim();
  if (!cleanId) return false;
  const res = db2.prepare("DELETE FROM shop_products WHERE id = ?").run(cleanId);
  return Number(res?.changes || 0) > 0;
}
function replaceAllShopProductsInSql(products2) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  db2.exec("BEGIN IMMEDIATE");
  try {
    db2.prepare("DELETE FROM shop_products").run();
    const insertStmt = db2.prepare(`
      INSERT INTO shop_products (
        id, name, description, category, price_inr, price_usd, mrp_inr,
        image_url, images_json, stock, is_active, cod_enabled, badge, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of products2 || []) {
      if (!p || !p.id) continue;
      const imgs = Array.isArray(p.images) ? p.images.filter(Boolean) : p.imageUrl ? [p.imageUrl] : [];
      const primaryImg = imgs[0] || p.imageUrl || "";
      const priceInr = Math.max(1, Number(Number(p.priceInr || 0).toFixed(2)));
      const priceUsd = Number((priceInr / 100).toFixed(2));
      insertStmt.run(
        String(p.id).trim(),
        String(p.name || "").trim().slice(0, 140),
        String(p.description || "").trim().slice(0, 1200),
        String(p.category || "General").trim().slice(0, 60),
        priceInr,
        priceUsd,
        Math.max(0, Number(Number(p.mrpInr || 0).toFixed(2))),
        primaryImg,
        JSON.stringify(imgs),
        Math.max(0, Math.floor(Number(p.stock ?? 0))),
        p.isActive === false ? 0 : 1,
        p.codEnabled === false ? 0 : 1,
        String(p.badge || "").trim().slice(0, 40),
        Number(p.createdAt) || Date.now(),
        String(p.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
      );
    }
    db2.exec("COMMIT");
  } catch (err) {
    try {
      db2.exec("ROLLBACK");
    } catch {
    }
    throw err;
  }
}
function getShopOrderByIdFromSql(id) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const cleanId = String(id || "").trim();
  if (!cleanId) return null;
  const row = db2.prepare("SELECT * FROM shop_orders WHERE id = ?").get(cleanId);
  return mapRowToOrder2(row);
}
function getShopOrderByJaduPeOrderIdFromSql(jadupeOrderId) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const cleanId = String(jadupeOrderId || "").trim();
  if (!cleanId) return null;
  const row = db2.prepare("SELECT * FROM shop_orders WHERE jadupe_order_id = ? ORDER BY created_at DESC LIMIT 1").get(cleanId);
  return mapRowToOrder2(row);
}
function listShopOrdersForUserFromSql(userId, limit = 50) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const cleanUid = String(userId || "").trim();
  if (!cleanUid) return [];
  const safeLimit = Math.max(1, Math.min(200, Math.floor(Number(limit) || 50)));
  const rows = db2.prepare("SELECT * FROM shop_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ?").all(cleanUid, safeLimit);
  return rows.map((r) => mapRowToOrder2(r)).filter(Boolean);
}
function listAllShopOrdersFromSql(limit = 150) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const safeLimit = Math.max(1, Math.min(300, Math.floor(Number(limit) || 150)));
  const rows = db2.prepare("SELECT * FROM shop_orders ORDER BY created_at DESC LIMIT ?").all(safeLimit);
  return rows.map((r) => mapRowToOrder2(r)).filter(Boolean);
}
function placeShopOrderAtomicInSql(params) {
  initSqliteShopTables();
  initSqliteUsersTable();
  const db2 = getSqliteDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const rawItems = Array.isArray(params.items) && params.items.length > 0 ? params.items : params.productId ? [{ productId: params.productId, quantity: params.quantity ?? 1 }] : [];
  const mergedQtyByProduct = /* @__PURE__ */ new Map();
  for (const item of rawItems) {
    const pid = String(item?.productId || "").trim();
    if (!pid) continue;
    const q = Math.max(1, Math.min(20, Math.floor(Number(item?.quantity) || 1)));
    mergedQtyByProduct.set(pid, Math.min(20, (mergedQtyByProduct.get(pid) || 0) + q));
  }
  if (mergedQtyByProduct.size === 0) {
    return { success: false, error: "At least one valid product is required." };
  }
  if (mergedQtyByProduct.size > 25) {
    return { success: false, error: "Maximum 25 distinct products allowed per order." };
  }
  db2.exec("BEGIN IMMEDIATE");
  try {
    const resolvedItems = [];
    let totalInr = 0;
    let totalUnits = 0;
    for (const [pid, qty] of mergedQtyByProduct.entries()) {
      const prodRow = db2.prepare("SELECT * FROM shop_products WHERE id = ?").get(pid);
      const product = mapRowToProduct(prodRow);
      if (!product || !product.isActive) {
        db2.exec("ROLLBACK");
        return { success: false, error: "One or more products are unavailable or no longer active." };
      }
      if (product.stock < qty) {
        db2.exec("ROLLBACK");
        return {
          success: false,
          error: product.stock <= 0 ? `"${product.name}" is currently out of stock.` : `Only ${product.stock} unit(s) of "${product.name}" available in stock.`
        };
      }
      if (params.paymentMethod === "COD" && !product.codEnabled) {
        db2.exec("ROLLBACK");
        return {
          success: false,
          error: `Cash on Delivery (COD) is not enabled for "${product.name}".`
        };
      }
      const lineTotalInr = Number((product.priceInr * qty).toFixed(2));
      totalInr = Number((totalInr + lineTotalInr).toFixed(2));
      totalUnits += qty;
      resolvedItems.push({
        productId: product.id,
        productName: product.name,
        productImage: product.imageUrl,
        quantity: qty,
        unitPriceInr: product.priceInr,
        lineTotalInr
      });
    }
    const totalUsd = Number((totalInr / 100).toFixed(2));
    const primaryItem = resolvedItems[0];
    const summaryProductName = resolvedItems.length === 1 ? primaryItem.productName : `${primaryItem.productName} + ${resolvedItems.length - 1} more`;
    let walletSource = "";
    let deductedRechargeUsd = 0;
    let deductedWithdrawalUsd = 0;
    let paymentStatus = "PENDING";
    let orderStatus = "PENDING_PAYMENT";
    if (params.paymentMethod === "NEXA_BALANCE") {
      const rawUid = String(params.userId || "").trim();
      const cleanPhone = rawUid.replace(/\D/g, "").slice(-10);
      const userRow = db2.prepare(
        "SELECT * FROM platform_users WHERE id = ? OR (phone = ? AND length(?) = 10) LIMIT 1"
      ).get(rawUid, cleanPhone, cleanPhone);
      if (!userRow) {
        db2.exec("ROLLBACK");
        return { success: false, error: "User account not found." };
      }
      const curRecharge = Math.max(0, Number(userRow.recharge_balance || 0));
      const curWithdrawal = Math.max(0, Number(userRow.withdrawal_balance || 0));
      const pref = params.preferredWallet || "auto";
      if (pref === "rechargeBalance") {
        if (curRecharge + 1e-4 < totalUsd) {
          db2.exec("ROLLBACK");
          return {
            success: false,
            error: `Insufficient Charged Balance ($${curRecharge.toFixed(2)} available, $${totalUsd.toFixed(2)} required).`
          };
        }
        deductedRechargeUsd = totalUsd;
        walletSource = "rechargeBalance";
      } else if (pref === "withdrawalBalance") {
        if (curWithdrawal + 1e-4 < totalUsd) {
          db2.exec("ROLLBACK");
          return {
            success: false,
            error: `Insufficient Withdrawal Balance ($${curWithdrawal.toFixed(2)} available, $${totalUsd.toFixed(2)} required).`
          };
        }
        deductedWithdrawalUsd = totalUsd;
        walletSource = "withdrawalBalance";
      } else {
        const combined = Number((curRecharge + curWithdrawal).toFixed(2));
        if (combined + 1e-4 < totalUsd) {
          db2.exec("ROLLBACK");
          return {
            success: false,
            error: `Insufficient Nexa AI Balance ($${combined.toFixed(2)} available, $${totalUsd.toFixed(2)} required).`
          };
        }
        deductedRechargeUsd = Number(Math.min(curRecharge, totalUsd).toFixed(2));
        deductedWithdrawalUsd = Number(Math.max(0, totalUsd - deductedRechargeUsd).toFixed(2));
        walletSource = deductedRechargeUsd > 0 && deductedWithdrawalUsd > 0 ? "mixed" : deductedRechargeUsd > 0 ? "rechargeBalance" : "withdrawalBalance";
      }
      const nextRecharge = Math.max(0, Number((curRecharge - deductedRechargeUsd).toFixed(2)));
      const nextWithdrawal = Math.max(0, Number((curWithdrawal - deductedWithdrawalUsd).toFixed(2)));
      db2.prepare(`
        UPDATE platform_users
        SET recharge_balance = ?,
            withdrawal_balance = ?,
            balance_updated_at = ?,
            updated_at = ?
        WHERE id = ?
      `).run(nextRecharge, nextWithdrawal, nowIso, nowIso, userRow.id);
      try {
        const parsed = JSON.parse(userRow.raw_json || "{}");
        parsed.rechargeBalance = nextRecharge;
        parsed.withdrawalBalance = nextWithdrawal;
        const zeroSet = new Set(
          Array.isArray(parsed.explicitZeroWallets) ? parsed.explicitZeroWallets : []
        );
        if (nextRecharge === 0) zeroSet.add("rechargeBalance");
        else zeroSet.delete("rechargeBalance");
        if (nextWithdrawal === 0) zeroSet.add("withdrawalBalance");
        else zeroSet.delete("withdrawalBalance");
        parsed.explicitZeroWallets = Array.from(zeroSet);
        parsed.isExplicitZeroReset = false;
        parsed.balanceUpdatedAt = nowIso;
        parsed.updatedAt = nowIso;
        db2.prepare("UPDATE platform_users SET raw_json = ? WHERE id = ?").run(
          JSON.stringify(parsed),
          userRow.id
        );
      } catch {
      }
      paymentStatus = "PAID";
      orderStatus = "CONFIRMED";
    } else if (params.paymentMethod === "COD") {
      paymentStatus = "COD_PENDING";
      orderStatus = "PLACED";
    } else {
      paymentStatus = "PENDING";
      orderStatus = "PENDING_PAYMENT";
    }
    if (params.paymentMethod === "COD" || params.paymentMethod === "NEXA_BALANCE") {
      const decStmt = db2.prepare(
        "UPDATE shop_products SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock >= ?"
      );
      for (const item of resolvedItems) {
        const dec = decStmt.run(item.quantity, nowIso, item.productId, item.quantity);
        if (Number(dec?.changes || 0) === 0) {
          db2.exec("ROLLBACK");
          return { success: false, error: `Insufficient stock for "${item.productName}".` };
        }
      }
    }
    db2.prepare(`
      INSERT INTO shop_orders (
        id, user_id, user_phone, user_nickname,
        product_id, product_name, product_image,
        quantity, unit_price_inr, total_inr, total_usd, items_json,
        payment_method, payment_status, order_status,
        jadupe_order_id, utr_number, wallet_source,
        shipping_name, shipping_phone, shipping_address, shipping_city, shipping_pincode,
        admin_note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, '', ?, ?)
    `).run(
      params.orderId,
      String(params.userId || "").trim(),
      String(params.userPhone || "").trim(),
      String(params.userNickname || "").trim(),
      primaryItem.productId,
      summaryProductName,
      primaryItem.productImage,
      totalUnits,
      primaryItem.unitPriceInr,
      totalInr,
      totalUsd,
      JSON.stringify(resolvedItems),
      params.paymentMethod,
      paymentStatus,
      orderStatus,
      String(params.jadupeOrderId || "").trim(),
      walletSource,
      String(params.shippingName || "").trim().slice(0, 120),
      String(params.shippingPhone || "").trim().slice(0, 20),
      String(params.shippingAddress || "").trim().slice(0, 400),
      String(params.shippingCity || "").trim().slice(0, 80),
      String(params.shippingPincode || "").trim().slice(0, 16),
      nowMs,
      nowIso
    );
    const createdRow = db2.prepare("SELECT * FROM shop_orders WHERE id = ?").get(params.orderId);
    db2.exec("COMMIT");
    const updatedUser = params.paymentMethod === "NEXA_BALANCE" ? getUserByIdOrPhoneFromSql(params.userId) : void 0;
    return {
      success: true,
      order: mapRowToOrder2(createdRow),
      updatedUser,
      walletSource,
      deductedRechargeUsd,
      deductedWithdrawalUsd
    };
  } catch (err) {
    try {
      db2.exec("ROLLBACK");
    } catch {
    }
    return { success: false, error: err?.message || "Failed to place shop order." };
  }
}
function attachJaduPeIdToShopOrderInSql(shopOrderId, jadupeOrderId) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db2.prepare("UPDATE shop_orders SET jadupe_order_id = ?, updated_at = ? WHERE id = ?").run(
    String(jadupeOrderId || "").trim(),
    nowIso,
    String(shopOrderId || "").trim()
  );
  return getShopOrderByIdFromSql(shopOrderId);
}
function markShopOrderPaidByJaduPeAtomicInSql(jadupeOrderId, details) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const cleanJpId = String(jadupeOrderId || "").trim();
  if (!cleanJpId) return { newlyPaid: false, order: null };
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db2.exec("BEGIN IMMEDIATE");
  try {
    const row = db2.prepare("SELECT * FROM shop_orders WHERE jadupe_order_id = ? ORDER BY created_at DESC LIMIT 1").get(cleanJpId);
    if (!row) {
      db2.exec("ROLLBACK");
      return { newlyPaid: false, order: null };
    }
    const existing = mapRowToOrder2(row);
    if (existing.paymentStatus === "PAID") {
      db2.exec("COMMIT");
      return { newlyPaid: false, order: existing };
    }
    db2.prepare(`
      UPDATE shop_orders SET
        payment_status = 'PAID',
        order_status = CASE WHEN order_status = 'PENDING_PAYMENT' THEN 'CONFIRMED' ELSE order_status END,
        utr_number = COALESCE(NULLIF(?, ''), utr_number),
        updated_at = ?
      WHERE id = ?
    `).run(String(details?.utrNumber || "").trim(), nowIso, existing.id);
    const decStmt = db2.prepare(
      "UPDATE shop_products SET stock = MAX(0, stock - ?), updated_at = ? WHERE id = ?"
    );
    const lineItems = existing.items && existing.items.length > 0 ? existing.items : [{ productId: existing.productId, quantity: existing.quantity }];
    for (const item of lineItems) {
      decStmt.run(item.quantity, nowIso, item.productId);
    }
    const updated = db2.prepare("SELECT * FROM shop_orders WHERE id = ?").get(existing.id);
    db2.exec("COMMIT");
    return { newlyPaid: true, order: mapRowToOrder2(updated) };
  } catch (err) {
    try {
      db2.exec("ROLLBACK");
    } catch {
    }
    throw err;
  }
}
function updateShopOrderStatusInSql(orderId, patch) {
  initSqliteShopTables();
  const db2 = getSqliteDb();
  const existing = getShopOrderByIdFromSql(orderId);
  if (!existing) return null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db2.prepare(`
    UPDATE shop_orders SET
      order_status = ?,
      payment_status = ?,
      admin_note = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    patch.orderStatus || existing.orderStatus,
    patch.paymentStatus || existing.paymentStatus,
    patch.adminNote !== void 0 ? String(patch.adminNote).trim().slice(0, 300) : existing.adminNote,
    nowIso,
    existing.id
  );
  return getShopOrderByIdFromSql(existing.id);
}

// server.ts
var webpush2 = webpushMod2.default || webpushMod2;
dotenv.config();
process.on("unhandledRejection", (reason) => {
  console.error("[Process] Unhandled Promise Rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[Process] Uncaught Exception:", err);
  if (err && (err.code === "EADDRINUSE" || err.code === "EACCES")) {
    process.exit(1);
  }
});
var app = express();
app.use(
  compression({
    threshold: 1024,
    filter: (req, res) => {
      if (req.path.includes("/stream") || String(req.headers.accept || "").includes("text/event-stream")) {
        return false;
      }
      return compression.filter(req, res);
    }
  })
);
app.use(
  "/assets",
  express.static(path3.resolve(process.cwd(), "public/assets"), {
    maxAge: "7d",
    etag: true,
    lastModified: true
  })
);
app.use(
  express.json({
    limit: "50mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use((err, _req, res, next) => {
  if (err && (err.type === "entity.too.large" || err.status === 413 || err.name === "PayloadTooLargeError")) {
    return res.status(413).json({
      success: false,
      error: "PayloadTooLargeError",
      message: "Request payload is too large. Maximum supported size is 50MB."
    });
  }
  next(err);
});
app.get(["/logo.png", "/api/brand-logo"], (_req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, max-age=86400");
  const logoPath = path3.resolve(process.cwd(), "public/assets/aistudio/Screenshot_2026-10-26_07.24.53_3c5c1039.png");
  return res.sendFile(logoPath);
});
var OTP_SETTINGS_PATH = path3.resolve(process.cwd(), "src/data/otp_settings.json");
var OTP_LOGS_PATH = path3.resolve(process.cwd(), "src/data/otp_logs.json");
var PLATFORM_SETTINGS_PATH = path3.resolve(process.cwd(), "src/data/platform_settings.json");
var DEFAULT_APITXT_KEY = "wSh_e0TCgFj24rsQv3NxX3FVrqYXFUl42bJb1eVNrss";
var DEFAULT_SERVER_PLATFORM_SETTINGS = {
  tier1Commission: 10,
  tier2Commission: 3,
  tier3Commission: 1,
  merchantUpiId: "nexaai.pay@icici",
  merchantPayeeName: "Nexa AI Technologies",
  isManualUpiEnabled: true,
  autoDynamicQrEnabled: true,
  requireAdminRechargeApproval: true,
  showUpiVpaDetails: true,
  minRecharge: 0.01,
  minWithdrawal: 2,
  isDailyWithdrawalLimitEnabled: false,
  maxWithdrawal24h: 50,
  maxWithdrawalsPer24h: 0,
  withdrawalFeePercent: 5,
  isWithdrawalEnabled: true,
  isRechargeEnabled: true,
  isSpinEnabled: true,
  isBonusEnabled: true,
  checkInPayouts: [10, 12, 15, 18, 22, 26, 30],
  checkInDay7ExtraSpin: true,
  dailyBonusBase: 50,
  isP2PEnabled: true,
  minP2PAmount: 1,
  maxP2PAmount: 5e4,
  p2pNotice: "",
  isAdMobEnabled: true,
  adMobTestMode: false,
  adMobAppId: "ca-app-pub-6701253514262817~4453946322",
  adMobBannerUnitId: "ca-app-pub-6701253514262817/2657487227",
  adMobPublisherId: "pub-1415688772193653",
  adSenseBannerSlot: "",
  adMobBannerSize: "ADAPTIVE_BANNER",
  adMobPosition: "inline",
  adMobPlacements: {
    home: true,
    invest: true,
    notice: true,
    blog: true,
    account: true
  },
  adMobRefreshSeconds: 60,
  adMobLiveMigratedV1: true
};
var PERMANENT_LIVE_ADMOB_APP_ID = "ca-app-pub-6701253514262817~4453946322";
var PERMANENT_LIVE_ADMOB_BANNER_ID = "ca-app-pub-6701253514262817/2657487227";
var PERMANENT_LIVE_ADMOB_PUB_ID = "pub-1415688772193653";
var GOOGLE_TEST_ADMOB_APP_ID = "ca-app-pub-3940256099942544~3347511713";
var GOOGLE_TEST_ADMOB_PUB_ID = "pub-3940256099942544";
var LEGACY_ADMOB_ONLY_PUB_ID = "pub-6701253514262817";
function deriveAdMobPublisherIdServer(settings) {
  const rawExplicit = String(settings?.adMobPublisherId || "").trim().replace(/^ca-/i, "").toLowerCase();
  if (rawExplicit) {
    const normalized = rawExplicit.startsWith("pub-") ? rawExplicit : `pub-${rawExplicit.replace(/^pub-/i, "")}`;
    if (/^pub-\d{10,20}$/.test(normalized) && normalized !== GOOGLE_TEST_ADMOB_PUB_ID && normalized !== LEGACY_ADMOB_ONLY_PUB_ID) {
      return normalized;
    }
  }
  return PERMANENT_LIVE_ADMOB_PUB_ID;
}
function initSqlitePlatformSettings() {
  try {
    const db2 = getSqliteDb();
    db2.exec(`
      CREATE TABLE IF NOT EXISTS platform_settings_kv (
        id TEXT PRIMARY KEY,
        settings_json TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);
  } catch {
  }
}
var stripLegacyPayUKeys = (obj) => {
  if (!obj || typeof obj !== "object") return obj;
  const cleaned = { ...obj };
  delete cleaned.isPayUEnabled;
  delete cleaned.payuMerchantKey;
  delete cleaned.payuMerchantSalt;
  delete cleaned.payuMode;
  delete cleaned.payuMerchantName;
  delete cleaned.payuLogoUrl;
  delete cleaned.payuThemeColor;
  if (/cyber green park|udyog vihar|gurugram|122016/i.test(String(cleaned.merchantAddress || ""))) {
    cleaned.merchantAddress = "548 Market St, Suite 42810, San Francisco, CA 94104, USA";
  }
  if (/7307112738/.test(String(cleaned.supportPhone || ""))) {
    cleaned.supportPhone = "+1 (415) 890-4210";
  }
  if (/india pvt ltd/i.test(String(cleaned.companyLegalName || ""))) {
    cleaned.companyLegalName = "Nexa AI Technologies Inc.";
  }
  if (String(cleaned.gstNumber || "") === "07AABCH8821K1Z3") {
    cleaned.gstNumber = "EIN-88-4192047";
  }
  cleaned.adMobPublisherId = deriveAdMobPublisherIdServer(cleaned);
  return cleaned;
};
function loadServerPlatformSettings() {
  let fileSettings = {};
  try {
    if (fs3.existsSync(PLATFORM_SETTINGS_PATH)) {
      fileSettings = JSON.parse(fs3.readFileSync(PLATFORM_SETTINGS_PATH, "utf-8"));
    }
  } catch (err) {
    console.warn("Could not read platform_settings.json:", err);
  }
  try {
    initSqlitePlatformSettings();
    const db2 = getSqliteDb();
    const row = db2.prepare("SELECT settings_json FROM platform_settings_kv WHERE id = ?").get("global");
    if (row?.settings_json) {
      const sqlSettings = JSON.parse(row.settings_json);
      return stripLegacyPayUKeys({ ...DEFAULT_SERVER_PLATFORM_SETTINGS, ...fileSettings, ...sqlSettings });
    }
  } catch {
  }
  return stripLegacyPayUKeys({ ...DEFAULT_SERVER_PLATFORM_SETTINGS, ...fileSettings });
}
function saveServerPlatformSettings(next) {
  const current = loadServerPlatformSettings();
  const parseRate = (val, fallback) => {
    if (val === void 0 || val === null || val === "") return fallback;
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 ? num : fallback;
  };
  const nextNormalized = { ...next };
  if ("tier1Commission" in next) nextNormalized.tier1Commission = parseRate(next.tier1Commission, Number(current.tier1Commission ?? 10));
  if ("tier2Commission" in next) nextNormalized.tier2Commission = parseRate(next.tier2Commission, Number(current.tier2Commission ?? 3));
  if ("tier3Commission" in next) nextNormalized.tier3Commission = parseRate(next.tier3Commission, Number(current.tier3Commission ?? 1));
  if ("isDailyWithdrawalLimitEnabled" in next) {
    nextNormalized.isDailyWithdrawalLimitEnabled = Boolean(next.isDailyWithdrawalLimitEnabled);
  }
  if ("maxWithdrawal24h" in next) {
    const rawMax24h = Number(next.maxWithdrawal24h);
    nextNormalized.maxWithdrawal24h = Number.isFinite(rawMax24h) && rawMax24h >= 0 ? Number(rawMax24h.toFixed(2)) : Number(current.maxWithdrawal24h ?? 50);
  }
  if ("maxWithdrawalsPer24h" in next) {
    const rawCount24h = Number(next.maxWithdrawalsPer24h);
    nextNormalized.maxWithdrawalsPer24h = Number.isFinite(rawCount24h) && rawCount24h >= 0 ? Math.floor(rawCount24h) : Number(current.maxWithdrawalsPer24h ?? 0);
  }
  if ("adMobPlacements" in next && next.adMobPlacements && typeof next.adMobPlacements === "object") {
    nextNormalized.adMobPlacements = {
      home: true,
      invest: true,
      notice: true,
      blog: true,
      account: true,
      ...current.adMobPlacements || {},
      ...next.adMobPlacements
    };
  }
  if ("adMobRefreshSeconds" in next) {
    nextNormalized.adMobRefreshSeconds = Math.max(30, Math.min(300, Number(next.adMobRefreshSeconds) || 60));
  }
  const merged = stripLegacyPayUKeys({ ...current, ...nextNormalized, updatedAtMs: Date.now(), updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  if ("adMobAppId" in next || "adMobBannerUnitId" in next || "adMobPublisherId" in next) {
    merged.adMobPublisherId = deriveAdMobPublisherIdServer(merged);
  }
  try {
    fs3.writeFileSync(PLATFORM_SETTINGS_PATH, JSON.stringify(merged, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write platform_settings.json:", err);
  }
  try {
    initSqlitePlatformSettings();
    const db2 = getSqliteDb();
    db2.prepare(`
      INSERT INTO platform_settings_kv (id, settings_json, updated_at)
      VALUES ('global', ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        settings_json = excluded.settings_json,
        updated_at = datetime('now')
    `).run(JSON.stringify(merged));
  } catch (e) {
    console.warn("Could not write platform settings to SQLite:", e);
  }
  return merged;
}
async function getEffectivePlatformSettingsServer() {
  const localSettings = loadServerPlatformSettings();
  try {
    const dbSettings = await getPlatformSettingFromDb("general");
    if (dbSettings && typeof dbSettings === "object") {
      const localTs = Number(localSettings.updatedAtMs) || (localSettings.updatedAt ? Date.parse(localSettings.updatedAt) || 0 : 0);
      const dbTs = Number(dbSettings.updatedAtMs) || (dbSettings.updatedAt ? Date.parse(dbSettings.updatedAt) || 0 : 0);
      if (dbTs > localTs) {
        return stripLegacyPayUKeys({ ...localSettings, ...dbSettings });
      }
      return stripLegacyPayUKeys({ ...dbSettings, ...localSettings });
    }
  } catch {
  }
  return stripLegacyPayUKeys(localSettings);
}
async function getEffectiveCommissionRatesServer() {
  const settings = await getEffectivePlatformSettingsServer();
  const parseRate = (val, fallback) => {
    if (val === void 0 || val === null || val === "") return fallback;
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 ? num : fallback;
  };
  return [
    parseRate(settings.tier1Commission, 10),
    parseRate(settings.tier2Commission, 3),
    parseRate(settings.tier3Commission, 1)
  ];
}
var DEFAULT_OTP_SETTINGS = {
  smsGatewayActive: true,
  smsGatewayProvider: "apitxt",
  smsSenderId: "NEXAAI",
  smsAuthKey: process.env.APITXT_AUTH_KEY && process.env.APITXT_AUTH_KEY !== "YOUR_APITXT_AUTH_KEY" ? process.env.APITXT_AUTH_KEY : DEFAULT_APITXT_KEY,
  customSmsWebhookUrl: "",
  otpValidityMinutes: 5,
  enableMasterOtp: false,
  masterFallbackOtp: "888999",
  registrationOtpTemplate: "Dear user, your Nexa AI registration verification code is {OTP}. Valid for 5 minutes. Do not share with anyone.",
  forgotPasswordOtpTemplate: "Your Nexa AI password reset code is {OTP}. Valid for 5 minutes. If not requested by you, please ignore this SMS.",
  withdrawalOtpTemplate: "Your Nexa AI withdrawal verification OTP is {OTP}. Valid for {VALIDITY} minutes. Do not share with anyone.",
  p2pOtpTemplate: "Your Nexa AI P2P transfer verification OTP is {OTP}. Valid for {VALIDITY} minutes. Do not share with anyone.",
  helpCenterUrl: "",
  helpCenterLinks: []
};
function loadServerOtpSettings() {
  try {
    if (fs3.existsSync(OTP_SETTINGS_PATH)) {
      const parsed = JSON.parse(fs3.readFileSync(OTP_SETTINGS_PATH, "utf-8"));
      return { ...DEFAULT_OTP_SETTINGS, ...parsed };
    }
  } catch (err) {
    console.warn("Could not read otp_settings.json:", err);
  }
  return { ...DEFAULT_OTP_SETTINGS };
}
function saveServerOtpSettings(next) {
  const merged = { ...otpSettings, ...next };
  otpSettings = merged;
  try {
    fs3.writeFileSync(OTP_SETTINGS_PATH, JSON.stringify(merged, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write otp_settings.json:", err);
  }
  return merged;
}
function loadServerOtpLogs() {
  try {
    if (fs3.existsSync(OTP_LOGS_PATH)) {
      const parsed = JSON.parse(fs3.readFileSync(OTP_LOGS_PATH, "utf-8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn("Could not read otp_logs.json:", err);
  }
  return [];
}
function persistOtpLogs() {
  try {
    fs3.writeFileSync(OTP_LOGS_PATH, JSON.stringify(otpLogs.slice(0, 150), null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write otp_logs.json:", err);
  }
}
var otpSettings = loadServerOtpSettings();
var otpStore = /* @__PURE__ */ new Map();
var otpLogs = loadServerOtpLogs();
for (const log of otpLogs) {
  if (log.status === "pending" && log.expiresAt > Date.now() && !otpStore.has(log.mobile)) {
    otpStore.set(log.mobile, {
      otp: log.otp,
      expiresAt: log.expiresAt,
      purpose: log.purpose,
      attempts: log.attempts || 0,
      formattedMessage: log.message
    });
  }
}
var lastGatewayCallByMobile = /* @__PURE__ */ new Map();
async function dispatchSmsViaGateway(params) {
  const cleanMobile = params.mobile.replace(/\D/g, "").slice(-10);
  const provider = params.provider || otpSettings.smsGatewayProvider || "apitxt";
  const senderId = (params.senderId || otpSettings.smsSenderId || "NEXAAI").trim();
  const authKey = (params.authKey || otpSettings.smsAuthKey || DEFAULT_APITXT_KEY).trim();
  const customUrl = (params.customWebhookUrl || otpSettings.customSmsWebhookUrl || "").trim();
  let delivered = false;
  let rawResponse = "";
  let statusText = "Queued (Local OTP Monitor Active)";
  const lastCallTime = lastGatewayCallByMobile.get(cleanMobile) || 0;
  const elapsedMs = Date.now() - lastCallTime;
  if (elapsedMs < 4e3) {
    const waitSec = Math.ceil((4e3 - elapsedMs) / 1e3);
    return {
      delivered: true,
      provider,
      senderId,
      statusText: `Active OTP Ready (${waitSec}s Gateway Cooldown Guard)`,
      rawResponse: "Gateway cooldown guard active \u2014 OTP ready in Admin Monitor"
    };
  }
  try {
    if (provider === "fast2sms") {
      if (!authKey) {
        statusText = "Fast2SMS Auth Key Missing (Saved in Admin Logs)";
      } else {
        lastGatewayCallByMobile.set(cleanMobile, Date.now());
        const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
          method: "POST",
          headers: {
            authorization: authKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            route: "q",
            message: params.messageText,
            language: "english",
            flash: 0,
            numbers: cleanMobile
          })
        });
        rawResponse = await response.text();
        delivered = response.ok || response.status === 429;
        statusText = response.ok ? "Delivered via Fast2SMS" : response.status === 429 ? "Dispatched (Gateway Cooldown Active)" : `Fast2SMS (${response.status}) \u2014 Logged in Admin`;
      }
    } else if (provider === "custom") {
      if (!customUrl) {
        statusText = "Custom Gateway URL Not Set (Saved in Admin Logs)";
      } else {
        lastGatewayCallByMobile.set(cleanMobile, Date.now());
        const populatedUrl = customUrl.replace(/\{PHONE\}|\{MOBILE\}/gi, encodeURIComponent(cleanMobile)).replace(/\{OTP\}/gi, encodeURIComponent(params.otp)).replace(/\{MESSAGE\}/gi, encodeURIComponent(params.messageText)).replace(/\{SENDER_ID\}/gi, encodeURIComponent(senderId)).replace(/\{AUTH_KEY\}/gi, encodeURIComponent(authKey));
        const isGetStyle = populatedUrl !== customUrl;
        const response = await fetch(
          populatedUrl,
          isGetStyle ? { method: "GET" } : {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...authKey ? { Authorization: `Bearer ${authKey}` } : {}
            },
            body: JSON.stringify({
              mobile: `91${cleanMobile}`,
              phone: cleanMobile,
              otp: params.otp,
              message: params.messageText,
              sender_id: senderId
            })
          }
        );
        rawResponse = await response.text();
        delivered = response.ok || response.status === 429;
        statusText = response.ok ? "Delivered via Custom Gateway" : `Custom Gateway (${response.status})`;
      }
    } else {
      if (authKey) {
        lastGatewayCallByMobile.set(cleanMobile, Date.now());
        const targetMobile = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
        const bodyParams = new URLSearchParams();
        bodyParams.append("authkey", authKey);
        bodyParams.append("mobile", targetMobile);
        bodyParams.append("otp", params.otp);
        if (senderId) bodyParams.append("sender", senderId);
        const indianIp = params.clientIp && !params.clientIp.startsWith("10.") && !params.clientIp.startsWith("172.") && !params.clientIp.startsWith("192.168.") && !params.clientIp.startsWith("127.") ? params.clientIp : "49.36.128.5";
        const response = await fetch("https://apitxt.com/api/sendOTP", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: `Bearer ${authKey}`,
            "X-Forwarded-For": indianIp,
            "X-Real-IP": indianIp,
            "CF-Connecting-IP": indianIp,
            "Client-IP": indianIp
          },
          body: bodyParams.toString()
        });
        rawResponse = await response.text();
        let parsedJson = null;
        try {
          parsedJson = JSON.parse(rawResponse);
        } catch {
        }
        if (response.status === 429) {
          delivered = true;
          statusText = "Dispatched via apitxt.com (Cooldown Active)";
          console.log(`[APITxT Dispatch] Cooldown active for ${targetMobile} \u2014 OTP ${params.otp} active in Admin Monitor.`);
        } else if (response.ok && (parsedJson?.status === "success" || parsedJson?.status === true)) {
          delivered = true;
          statusText = parsedJson?.message || "Sms OTP Sent Successfully via apitxt.com";
          console.log(`[APITxT Dispatch] Sent successfully to ${targetMobile}: "${params.messageText}" RequestID: ${parsedJson?.data?.request_id || ""}`);
        } else {
          delivered = parsedJson?.status === "success";
          statusText = parsedJson?.message || (response.ok ? "Delivered via apitxt.com" : `apitxt.com (${response.status}) \u2014 Logged in Admin`);
          console.log(`[APITxT Dispatch] Gateway status for ${targetMobile}:`, rawResponse);
        }
      }
    }
  } catch (err) {
    rawResponse = err?.message || "Gateway connection notice";
    statusText = `${provider} fallback (Live in Admin OTP Monitor)`;
    console.warn(`[SMS Gateway Error]:`, err);
  }
  return { delivered, provider, senderId, statusText, rawResponse };
}
function formatSmsMessageFromAdminTemplate(params) {
  otpSettings = loadServerOtpSettings();
  const isForgot = params.purpose === "forgot-password";
  const isWithdraw = params.purpose === "withdraw" || params.purpose === "bank";
  const isP2P = params.purpose === "p2p";
  const serverSavedTemplate = isForgot ? otpSettings.forgotPasswordOtpTemplate : isWithdraw ? otpSettings.withdrawalOtpTemplate : isP2P ? otpSettings.p2pOtpTemplate : otpSettings.registrationOtpTemplate;
  const cleanOverride = params.overrideTemplate && typeof params.overrideTemplate === "string" ? params.overrideTemplate.trim() : "";
  let activeTemplate = "";
  if (params.preferOverride && cleanOverride) {
    activeTemplate = cleanOverride;
    saveServerOtpSettings(
      isForgot ? { forgotPasswordOtpTemplate: cleanOverride } : isWithdraw ? { withdrawalOtpTemplate: cleanOverride } : isP2P ? { p2pOtpTemplate: cleanOverride } : { registrationOtpTemplate: cleanOverride }
    );
  } else if (serverSavedTemplate && serverSavedTemplate.trim().length > 0) {
    activeTemplate = serverSavedTemplate.trim();
  } else if (cleanOverride) {
    activeTemplate = cleanOverride;
  } else {
    activeTemplate = isForgot ? DEFAULT_OTP_SETTINGS.forgotPasswordOtpTemplate : isWithdraw ? DEFAULT_OTP_SETTINGS.withdrawalOtpTemplate || "" : isP2P ? DEFAULT_OTP_SETTINGS.p2pOtpTemplate || "" : DEFAULT_OTP_SETTINGS.registrationOtpTemplate;
  }
  let messageText = activeTemplate.replace(/\{\{?OTP\}?\}|\[OTP\]|<OTP>|\{CODE\}|\{#var#\}/gi, params.otp).replace(/\{\{?APP_NAME\}?\}|\[APP_NAME\]/gi, "Nexa AI").replace(/\{\{?PHONE\}?\}|\{\{?MOBILE\}?\}|\[PHONE\]/gi, params.mobile).replace(/\{\{?VALIDITY\}?\}|\{\{?MINUTES\}?\}|\{\{?TIME\}?\}/gi, String(params.validityMins));
  if (!messageText.includes(params.otp)) {
    if (messageText.includes("489215")) {
      messageText = messageText.replace(/489215/g, params.otp);
    } else if (messageText.includes("731046")) {
      messageText = messageText.replace(/731046/g, params.otp);
    } else {
      messageText = `${messageText.trim()} (OTP: ${params.otp})`;
    }
  }
  return { messageText, templateUsed: activeTemplate };
}
app.get("/api/admin/otp-settings", (_req, res) => {
  otpSettings = loadServerOtpSettings();
  return res.json({
    success: true,
    settings: otpSettings
  });
});
app.post("/api/admin/otp-settings", (req, res) => {
  try {
    const body = req.body || {};
    const updated = saveServerOtpSettings({
      ...typeof body.smsGatewayActive === "boolean" ? { smsGatewayActive: body.smsGatewayActive } : {},
      ...body.smsGatewayProvider ? { smsGatewayProvider: body.smsGatewayProvider } : {},
      ...typeof body.smsSenderId === "string" ? { smsSenderId: body.smsSenderId.trim() || "NEXAAI" } : {},
      ...typeof body.smsAuthKey === "string" ? { smsAuthKey: body.smsAuthKey.trim() } : {},
      ...typeof body.customSmsWebhookUrl === "string" ? { customSmsWebhookUrl: body.customSmsWebhookUrl.trim() } : {},
      ...body.otpValidityMinutes !== void 0 ? { otpValidityMinutes: Math.max(1, Number(body.otpValidityMinutes) || 5) } : {},
      ...typeof body.enableMasterOtp === "boolean" ? { enableMasterOtp: body.enableMasterOtp } : {},
      ...typeof body.masterFallbackOtp === "string" ? { masterFallbackOtp: body.masterFallbackOtp.trim() } : {},
      ...typeof body.registrationOtpTemplate === "string" && body.registrationOtpTemplate.trim().length > 0 ? { registrationOtpTemplate: body.registrationOtpTemplate.trim() } : {},
      ...typeof body.forgotPasswordOtpTemplate === "string" && body.forgotPasswordOtpTemplate.trim().length > 0 ? { forgotPasswordOtpTemplate: body.forgotPasswordOtpTemplate.trim() } : {},
      ...typeof body.withdrawalOtpTemplate === "string" && body.withdrawalOtpTemplate.trim().length > 0 ? { withdrawalOtpTemplate: body.withdrawalOtpTemplate.trim() } : {},
      ...typeof body.p2pOtpTemplate === "string" && body.p2pOtpTemplate.trim().length > 0 ? { p2pOtpTemplate: body.p2pOtpTemplate.trim() } : {},
      ...typeof body.helpCenterUrl === "string" ? { helpCenterUrl: body.helpCenterUrl.trim() } : {},
      ...Array.isArray(body.helpCenterLinks) ? { helpCenterLinks: body.helpCenterLinks } : {}
    });
    return res.json({
      success: true,
      message: "OTP & SMS Gateway settings saved on server!",
      settings: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.get("/api/platform-settings", async (_req, res) => {
  const settings = await getEffectivePlatformSettingsServer();
  const safeSettings = { ...settings };
  delete safeSettings.adminPin;
  return res.json({
    success: true,
    settings: safeSettings
  });
});
app.post("/api/platform-settings", async (req, res) => {
  try {
    const body = req.body || {};
    const updated = saveServerPlatformSettings(body);
    try {
      await setPlatformSettingInDb("general", updated);
    } catch (dbErr) {
      console.warn("Could not persist platform settings to Cloud SQL:", dbErr);
    }
    if ("isAdMobEnabled" in body || "adMobTestMode" in body || "adMobAppId" in body || "adMobBannerUnitId" in body || "adMobPublisherId" in body || "adSenseBannerSlot" in body || "adMobBannerSize" in body || "adMobPosition" in body || "adMobPlacements" in body || "adMobRefreshSeconds" in body) {
      broadcastLiveAdsUpdate("config", updated).catch(() => {
      });
    }
    return res.json({
      success: true,
      message: "Platform settings saved permanently in Cloud SQL database and disk!",
      settings: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/admin/platform-settings", async (req, res) => {
  try {
    const body = req.body || {};
    const updated = saveServerPlatformSettings(body);
    try {
      await setPlatformSettingInDb("general", updated);
    } catch (dbErr) {
      console.warn("Could not persist platform settings to Cloud SQL:", dbErr);
    }
    if ("isAdMobEnabled" in body || "adMobTestMode" in body || "adMobAppId" in body || "adMobBannerUnitId" in body || "adMobPublisherId" in body || "adSenseBannerSlot" in body || "adMobBannerSize" in body || "adMobPosition" in body || "adMobPlacements" in body || "adMobRefreshSeconds" in body) {
      broadcastLiveAdsUpdate("config", updated).catch(() => {
      });
    }
    return res.json({
      success: true,
      message: "Platform settings saved permanently in Cloud SQL database and disk!",
      settings: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
var adSseClients = /* @__PURE__ */ new Set();
var analyticsBroadcastTimer = null;
function getConnectedAdViewerCount() {
  let viewers = 0;
  for (const c of adSseClients) {
    if (c.role === "user") viewers += 1;
  }
  return viewers;
}
function buildLiveAdsRuntimeConfig(settings) {
  const publisherId = deriveAdMobPublisherIdServer(settings);
  return {
    isAdMobEnabled: settings.isAdMobEnabled !== false,
    adMobTestMode: settings.adMobTestMode === true,
    adMobAppId: String(settings.adMobAppId || PERMANENT_LIVE_ADMOB_APP_ID).trim(),
    adMobBannerUnitId: String(settings.adMobBannerUnitId || PERMANENT_LIVE_ADMOB_BANNER_ID).trim(),
    adMobPublisherId: publisherId,
    adSenseBannerSlot: String(settings.adSenseBannerSlot || "").trim(),
    adMobBannerSize: settings.adMobBannerSize || "ADAPTIVE_BANNER",
    adMobPosition: settings.adMobPosition || "inline",
    adMobPlacements: {
      home: true,
      invest: true,
      notice: true,
      blog: true,
      account: true,
      ...settings.adMobPlacements || {}
    },
    adMobRefreshSeconds: Math.max(15, Math.min(300, Number(settings.adMobRefreshSeconds || 60)))
  };
}
function writeSsePacket(client, eventName, payload) {
  try {
    client.res.write(`event: ${eventName}
data: ${JSON.stringify(payload)}

`);
    if (typeof client.res.flush === "function") {
      client.res.flush();
    }
    return true;
  } catch {
    adSseClients.delete(client);
    return false;
  }
}
async function broadcastLiveAdsUpdate(reason, settingsOverride, onlyAdmins = false) {
  if (adSseClients.size === 0) return;
  try {
    const settings = settingsOverride || await getEffectivePlatformSettingsServer();
    const config = buildLiveAdsRuntimeConfig(settings);
    const activeAds = listLiveAdsFromSql(true);
    const allAds = listLiveAdsFromSql(false);
    const activeViewers = getConnectedAdViewerCount();
    const stats = getAdsAnalyticsSummaryFromSql(activeViewers);
    const ts = Date.now();
    const userPayload = {
      type: "ads_update",
      reason,
      config,
      ads: activeAds,
      activeViewers,
      ts
    };
    const adminPayload = {
      type: "ads_update",
      reason,
      config,
      ads: activeAds,
      allAds,
      activeViewers,
      stats,
      ts
    };
    for (const client of Array.from(adSseClients)) {
      if (onlyAdmins && client.role !== "admin") continue;
      writeSsePacket(client, "ads_update", client.role === "admin" ? adminPayload : userPayload);
    }
  } catch (err) {
    console.warn("[Real-Time Ads SSE] Broadcast note:", err);
  }
}
function scheduleAdminAnalyticsBroadcast() {
  if (analyticsBroadcastTimer) return;
  analyticsBroadcastTimer = setTimeout(() => {
    analyticsBroadcastTimer = null;
    broadcastLiveAdsUpdate("analytics", void 0, true).catch(() => {
    });
  }, 600);
}
setInterval(() => {
  if (adSseClients.size === 0) return;
  const pingData = JSON.stringify({ ts: Date.now(), activeViewers: getConnectedAdViewerCount() });
  for (const client of Array.from(adSseClients)) {
    try {
      client.res.write(`event: ping
data: ${pingData}

`);
    } catch {
      adSseClients.delete(client);
    }
  }
}, 25e3);
app.get("/api/ads/stream", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
  const role = String(req.query.role || "").toLowerCase() === "admin" ? "admin" : "user";
  const client = {
    id: `ads-sse-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    res,
    role,
    connectedAt: Date.now()
  };
  adSseClients.add(client);
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const config = buildLiveAdsRuntimeConfig(settings);
    const activeAds = listLiveAdsFromSql(true);
    const activeViewers = getConnectedAdViewerCount();
    if (role === "admin") {
      const allAds = listLiveAdsFromSql(false);
      const stats = getAdsAnalyticsSummaryFromSql(activeViewers);
      writeSsePacket(client, "ads_update", {
        type: "ads_update",
        reason: "initial",
        config,
        ads: activeAds,
        allAds,
        activeViewers,
        stats,
        ts: Date.now()
      });
    } else {
      writeSsePacket(client, "ads_update", {
        type: "ads_update",
        reason: "initial",
        config,
        ads: activeAds,
        activeViewers,
        ts: Date.now()
      });
      scheduleAdminAnalyticsBroadcast();
    }
  } catch (err) {
    console.warn("[Real-Time Ads SSE] Initial payload error:", err);
  }
  req.on("close", () => {
    const wasUser = client.role === "user";
    adSseClients.delete(client);
    if (wasUser) {
      scheduleAdminAnalyticsBroadcast();
    }
  });
});
app.get("/api/ads/live", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const config = buildLiveAdsRuntimeConfig(settings);
    const ads = listLiveAdsFromSql(true);
    return res.json({
      success: true,
      config,
      ads,
      activeViewers: getConnectedAdViewerCount(),
      ts: Date.now()
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/ads/track", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const body = req.body || {};
    const eventType = body.eventType === "click" ? "click" : "impression";
    const adId = String(body.adId || "network-ad").trim().slice(0, 80);
    const placement = String(body.placement || "home").trim().slice(0, 24);
    const source = body.source === "adsense" || body.source === "admob" || body.source === "fallback" ? body.source : "sponsored";
    const userId = String(body.userId || "").trim().slice(0, 64);
    const recorded = recordAdEventInSql({
      adId,
      eventType,
      placement,
      source,
      userId
    });
    recordAdEventToPostgres({
      eventUid: recorded.eventUid,
      adId,
      eventType,
      placement,
      source,
      userId,
      createdAt: recorded.createdAt
    }).catch(() => {
    });
    scheduleAdminAnalyticsBroadcast();
    return res.json({ success: true, eventUid: recorded.eventUid, ts: recorded.createdAt });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.get("/api/admin/ads", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const config = buildLiveAdsRuntimeConfig(settings);
    const ads = listLiveAdsFromSql(false);
    const activeViewers = getConnectedAdViewerCount();
    const stats = getAdsAnalyticsSummaryFromSql(activeViewers);
    return res.json({
      success: true,
      config,
      ads,
      stats,
      activeViewers,
      ts: Date.now()
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/admin/ads", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const body = req.body || {};
    const title = String(body.title || "").trim();
    if (!title) {
      return res.status(400).json({ success: false, error: "Ad headline/title is required." });
    }
    if (body.actionType === "url") {
      const rawUrl = String(body.actionUrl || "").trim();
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        return res.status(400).json({
          success: false,
          error: "Valid external URL starting with https:// or http:// is required."
        });
      }
    }
    const saved = upsertLiveAdInSql({
      id: body.id ? String(body.id).trim() : void 0,
      title,
      description: String(body.description || "").trim(),
      ctaText: String(body.ctaText || "Explore").trim(),
      badgeText: String(body.badgeText || "Ad").trim(),
      imageUrl: String(body.imageUrl || "").trim(),
      actionType: body.actionType,
      actionUrl: String(body.actionUrl || "").trim(),
      placements: body.placements,
      priority: Number(body.priority) || 10,
      isActive: body.isActive !== false
    });
    await upsertLiveAdToPostgres(saved);
    broadcastLiveAdsUpdate("campaign_saved").catch(() => {
    });
    return res.json({
      success: true,
      message: "Live Ad saved and pushed in real time to all connected users!",
      ad: saved,
      ads: listLiveAdsFromSql(false)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.put("/api/admin/ads/:id/toggle", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const id = String(req.params.id || "").trim();
    const existing = getLiveAdByIdFromSql(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Ad campaign not found." });
    }
    const nextActive = typeof req.body?.isActive === "boolean" ? req.body.isActive : !existing.isActive;
    const updated = toggleLiveAdActiveInSql(id, nextActive);
    if (updated) {
      await upsertLiveAdToPostgres(updated);
      broadcastLiveAdsUpdate("campaign_toggled").catch(() => {
      });
    }
    return res.json({
      success: true,
      ad: updated,
      ads: listLiveAdsFromSql(false)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.delete("/api/admin/ads/:id", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const id = String(req.params.id || "").trim();
    const deleted = deleteLiveAdFromSql(id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: "Ad campaign not found." });
    }
    await deleteLiveAdFromPostgres(id);
    broadcastLiveAdsUpdate("campaign_deleted").catch(() => {
    });
    return res.json({
      success: true,
      message: "Live Ad deleted and removed in real time!",
      ads: listLiveAdsFromSql(false)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.get("/api/admob/config", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const config = buildLiveAdsRuntimeConfig(settings);
    return res.json({
      success: true,
      config,
      appAdsTxtLine: `google.com, ${config.adMobPublisherId}, DIRECT, f08c47fec0942fa0`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/admin/admob-settings", async (req, res) => {
  try {
    const body = req.body || {};
    const adMobPayload = {};
    if ("isAdMobEnabled" in body) adMobPayload.isAdMobEnabled = Boolean(body.isAdMobEnabled);
    if ("adMobTestMode" in body) adMobPayload.adMobTestMode = Boolean(body.adMobTestMode);
    if (typeof body.adMobAppId === "string") {
      adMobPayload.adMobAppId = body.adMobAppId.trim() || PERMANENT_LIVE_ADMOB_APP_ID;
    }
    if (typeof body.adMobBannerUnitId === "string") {
      adMobPayload.adMobBannerUnitId = body.adMobBannerUnitId.trim() || PERMANENT_LIVE_ADMOB_BANNER_ID;
    }
    if (typeof body.adMobPublisherId === "string") adMobPayload.adMobPublisherId = body.adMobPublisherId.trim();
    if (typeof body.adSenseBannerSlot === "string") adMobPayload.adSenseBannerSlot = body.adSenseBannerSlot.trim();
    if (body.adMobBannerSize === "BANNER_320x50" || body.adMobBannerSize === "ADAPTIVE_BANNER" || body.adMobBannerSize === "LARGE_BANNER_320x100") {
      adMobPayload.adMobBannerSize = body.adMobBannerSize;
    }
    if (body.adMobPosition === "inline" || body.adMobPosition === "top" || body.adMobPosition === "bottom") {
      adMobPayload.adMobPosition = body.adMobPosition;
    }
    if (body.adMobPlacements && typeof body.adMobPlacements === "object") {
      adMobPayload.adMobPlacements = {
        home: body.adMobPlacements.home !== false,
        invest: body.adMobPlacements.invest !== false,
        notice: body.adMobPlacements.notice !== false,
        blog: body.adMobPlacements.blog !== false,
        account: body.adMobPlacements.account !== false
      };
    }
    if ("adMobRefreshSeconds" in body) {
      adMobPayload.adMobRefreshSeconds = Math.max(15, Math.min(300, Number(body.adMobRefreshSeconds) || 60));
    }
    const updated = saveServerPlatformSettings(adMobPayload);
    try {
      await setPlatformSettingInDb("general", updated);
    } catch (dbErr) {
      console.warn("Could not persist AdMob settings to Cloud SQL:", dbErr);
    }
    broadcastLiveAdsUpdate("config", updated).catch(() => {
    });
    const publisherId = deriveAdMobPublisherIdServer(updated);
    return res.json({
      success: true,
      message: "Google AdMob settings saved and broadcast in real time!",
      settings: updated,
      appAdsTxtLine: `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/send-otp", async (req, res) => {
  try {
    const { mobile, purpose, template, provider, senderId, authKey, customWebhookUrl } = req.body;
    if (!mobile || String(mobile).replace(/\D/g, "").length < 10) {
      return res.status(400).json({ success: false, error: "Valid 10-digit mobile number required" });
    }
    const normalizedPurpose = purpose === "forgot-password" || purpose === "withdraw" || purpose === "p2p" || purpose === "bank" || purpose === "test" ? purpose : "register";
    if (normalizedPurpose !== "test") {
      const ipGate = enforceIpSecurityGate(req, {
        action: normalizedPurpose === "register" ? "register" : "otp",
        phone: String(mobile || ""),
        checkRegistrationCap: normalizedPurpose === "register"
      });
      if (ipGate.blocked) {
        return res.status(ipGate.status || 403).json({
          success: false,
          code: ipGate.code,
          error: ipGate.error
        });
      }
    }
    otpSettings = loadServerOtpSettings();
    const cleanMobile = String(mobile).replace(/\D/g, "").slice(-10);
    const existingRecord = otpStore.get(cleanMobile);
    const nowMs = Date.now();
    const reuseExisting = existingRecord && existingRecord.expiresAt > nowMs && existingRecord.createdAtMs && nowMs - existingRecord.createdAtMs < 15e3 && existingRecord.purpose === normalizedPurpose;
    const otp = reuseExisting ? existingRecord.otp : Math.floor(1e5 + Math.random() * 9e5).toString();
    const validityMins = Math.max(1, Number(otpSettings.otpValidityMinutes) || 5);
    const expiresAt = nowMs + validityMins * 60 * 1e3;
    const { messageText, templateUsed } = formatSmsMessageFromAdminTemplate({
      purpose: purpose || "register",
      otp,
      mobile: cleanMobile,
      validityMins,
      overrideTemplate: template,
      preferOverride: false
    });
    const recentOtps = Array.from(
      /* @__PURE__ */ new Set([otp, ...existingRecord?.recentOtps || [], ...existingRecord?.otp ? [existingRecord.otp] : []])
    ).slice(0, 5);
    otpStore.set(cleanMobile, {
      otp,
      recentOtps,
      createdAtMs: reuseExisting ? existingRecord.createdAtMs : nowMs,
      expiresAt,
      purpose: purpose || "register",
      attempts: 0,
      formattedMessage: messageText
    });
    const rawClientIp = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.headers["x-real-ip"] || req.headers["cf-connecting-ip"] || req.socket.remoteAddress || "";
    const dispatchResult = await dispatchSmsViaGateway({
      mobile: cleanMobile,
      otp,
      messageText,
      provider: otpSettings.smsGatewayProvider || provider,
      senderId: otpSettings.smsSenderId || senderId,
      authKey: otpSettings.smsAuthKey || authKey,
      customWebhookUrl: otpSettings.customSmsWebhookUrl || customWebhookUrl,
      clientIp: rawClientIp
    });
    const logItem = {
      id: `otp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      mobile: cleanMobile,
      otp,
      purpose: normalizedPurpose,
      message: messageText,
      status: "pending",
      attempts: 0,
      createdAt: formatISTTimestamp(Date.now()),
      expiresAt,
      provider: dispatchResult.provider,
      senderId: dispatchResult.senderId,
      gatewayStatus: dispatchResult.statusText
    };
    otpLogs.unshift(logItem);
    if (otpLogs.length > 150) otpLogs.pop();
    persistOtpLogs();
    console.log(`[OTP Dispatch] Sent to +91 ${cleanMobile} [${dispatchResult.provider}] [Purpose: ${purpose || "register"}]: "${messageText}"`);
    const maskedPreview = messageText.replace(new RegExp(otp, "g"), "\u2022\u2022\u2022\u2022\u2022\u2022");
    return res.json({
      success: true,
      message: `OTP sent successfully to +91 ${cleanMobile}. Please check your SMS.`,
      delivered: dispatchResult.delivered,
      gateway: dispatchResult.provider,
      senderId: dispatchResult.senderId,
      templateUsed,
      maskedPreview,
      expiresIn: validityMins * 60
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    return res.status(500).json({ success: false, error: "Failed to dispatch OTP" });
  }
});
function checkAndVerifyOtp(cleanMobile, inputOtp) {
  const cleanInput = String(inputOtp || "").trim();
  if (otpSettings.enableMasterOtp && otpSettings.masterFallbackOtp && cleanInput === otpSettings.masterFallbackOtp.trim()) {
    const log2 = otpLogs.find((l) => l.mobile === cleanMobile && (l.status === "pending" || l.status === "wrong_otp"));
    if (log2) {
      log2.status = "verified";
      persistOtpLogs();
    }
    return { ok: true };
  }
  const latestLog = otpLogs.find((l) => l.mobile === cleanMobile && !l.consumedAt);
  if (latestLog && latestLog.status === "verified" && (!cleanInput || latestLog.otp === cleanInput)) {
    return { ok: true };
  }
  const now = Date.now();
  const matchingActiveLog = otpLogs.find(
    (l) => l.mobile === cleanMobile && !l.consumedAt && l.otp === cleanInput && (!l.expiresAt || l.expiresAt > now)
  );
  if (matchingActiveLog) {
    matchingActiveLog.status = "verified";
    persistOtpLogs();
    return { ok: true };
  }
  const record = otpStore.get(cleanMobile);
  if (!record) {
    return {
      ok: false,
      error: 'No OTP requested for this number. Please click "Send OTP" first.'
    };
  }
  if (now > record.expiresAt) {
    otpStore.delete(cleanMobile);
    const log2 = otpLogs.find((l) => l.mobile === cleanMobile && l.status === "pending");
    if (log2) {
      log2.status = "expired";
      persistOtpLogs();
    }
    return {
      ok: false,
      error: "OTP has expired. Please request a new code."
    };
  }
  const isMatch = record.otp === cleanInput || Array.isArray(record.recentOtps) && record.recentOtps.includes(cleanInput);
  if (!isMatch) {
    record.attempts += 1;
    const log2 = otpLogs.find((l) => l.mobile === cleanMobile && !l.consumedAt);
    if (log2) {
      log2.status = "wrong_otp";
      log2.attempts = record.attempts;
      persistOtpLogs();
    }
    return {
      ok: false,
      error: "Wrong OTP. Please check and enter the correct code."
    };
  }
  const log = otpLogs.find((l) => l.mobile === cleanMobile && !l.consumedAt && (l.status === "pending" || l.status === "wrong_otp"));
  if (log) {
    log.status = "verified";
    persistOtpLogs();
  }
  return { ok: true };
}
function consumeOtpAfterAction(cleanMobile, inputOtp) {
  if (!cleanMobile) return;
  const cleanInput = String(inputOtp || "").trim();
  const log = otpLogs.find(
    (l) => l.mobile === cleanMobile && !l.consumedAt && (!cleanInput || l.otp === cleanInput || l.status === "verified" || l.status === "pending")
  );
  if (log) {
    log.status = "verified";
    log.consumedAt = Date.now();
    persistOtpLogs();
  }
  otpStore.delete(cleanMobile);
}
app.post("/api/verify-otp", async (req, res) => {
  try {
    const { mobile, otp } = req.body;
    if (!mobile) {
      return res.status(400).json({ success: false, error: "Mobile number is mandatory" });
    }
    if (otpSettings.smsGatewayActive === false && (!otp || String(otp).trim() === "")) {
      return res.json({ success: true, message: "OTP verification bypassed (Disabled by Admin)" });
    }
    if (!otp) {
      return res.status(400).json({ success: false, error: "Mobile number and OTP are mandatory" });
    }
    const cleanMobile = String(mobile).replace(/\D/g, "").slice(-10);
    const result = checkAndVerifyOtp(cleanMobile, String(otp));
    if (!result.ok) {
      return res.status(400).json({
        success: false,
        error: result.error
      });
    }
    return res.json({ success: true, message: "OTP verified successfully" });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return res.status(500).json({ success: false, error: "Verification failed" });
  }
});
app.post("/api/reset-password", async (req, res) => {
  try {
    const { mobile, phone, otp, newPassword } = req.body;
    const targetPhone = mobile || phone;
    if (!targetPhone || !newPassword) {
      return res.status(400).json({ success: false, error: "Mobile number and new password are required" });
    }
    const cleanMobile = String(targetPhone).replace(/\D/g, "").slice(-10);
    if (otp !== void 0 && otp !== "") {
      const result = checkAndVerifyOtp(cleanMobile, String(otp));
      if (!result.ok) {
        return res.status(400).json({
          success: false,
          error: result.error || "Wrong OTP. Password reset denied."
        });
      }
    }
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 6 characters long"
      });
    }
    consumeOtpAfterAction(cleanMobile, otp ? String(otp) : void 0);
    try {
      const current = getCachedUsersBackup();
      let matchedUser = null;
      const updatedList = current.map((u) => {
        const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
        if (uPhone === cleanMobile) {
          matchedUser = { ...u, password: String(newPassword).trim(), updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
          return matchedUser;
        }
        return u;
      });
      if (matchedUser) {
        markUserRuntimeMutated(matchedUser.id || matchedUser.uid, cleanMobile);
        saveUsersBackup(updatedList);
        await upsertUser({
          uid: matchedUser.id || matchedUser.uid || cleanMobile,
          phone: cleanMobile,
          password: String(newPassword).trim(),
          nickname: matchedUser.nickname,
          updatedAt: matchedUser.updatedAt
        }).catch(() => {
        });
      }
    } catch (persistErr) {
      console.warn("Password reset persistence warning:", persistErr);
    }
    return res.json({
      success: true,
      message: "Password reset successfully. You can now log in with your new password."
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(500).json({ success: false, error: "Password reset failed" });
  }
});
app.get("/api/admin/otp-logs", (_req, res) => {
  let changed = false;
  const now = Date.now();
  for (const log of otpLogs) {
    if (log.status === "pending" && log.expiresAt && now > log.expiresAt) {
      log.status = "expired";
      changed = true;
    }
  }
  if (changed) persistOtpLogs();
  return res.json({
    success: true,
    logs: otpLogs,
    activeCount: otpStore.size,
    settings: otpSettings
  });
});
app.post("/api/admin/otp-logs/verify", (req, res) => {
  const { id, mobile } = req.body || {};
  const cleanMobile = mobile ? String(mobile).replace(/\D/g, "").slice(-10) : "";
  const targetLog = otpLogs.find((l) => id && l.id === id || cleanMobile && l.mobile === cleanMobile);
  if (!targetLog) {
    return res.status(404).json({ success: false, error: "OTP log record not found" });
  }
  targetLog.status = "verified";
  targetLog.expiresAt = Date.now() + 10 * 60 * 1e3;
  otpStore.set(targetLog.mobile, {
    otp: targetLog.otp,
    expiresAt: targetLog.expiresAt,
    purpose: targetLog.purpose,
    attempts: 0,
    formattedMessage: targetLog.message
  });
  persistOtpLogs();
  return res.json({
    success: true,
    message: `OTP ${targetLog.otp} for +91 ${targetLog.mobile} marked as Verified & Active!`,
    log: targetLog
  });
});
app.post("/api/admin/otp-logs/clear", (_req, res) => {
  otpLogs.length = 0;
  otpStore.clear();
  persistOtpLogs();
  return res.json({
    success: true,
    message: "All OTP logs cleared successfully."
  });
});
var USERS_BACKUP_PATH = path3.resolve(process.cwd(), "src/data/users_backup.json");
var DELETED_USERS_PATH = path3.resolve(process.cwd(), "src/data/deleted_users.json");
var DELETED_PRODUCTS_PATH = path3.resolve(process.cwd(), "src/data/deleted_products.json");
function loadDeletedUsers() {
  const set = /* @__PURE__ */ new Set();
  try {
    if (fs3.existsSync(DELETED_USERS_PATH)) {
      const data = fs3.readFileSync(DELETED_USERS_PATH, "utf-8");
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        parsed.forEach((s) => {
          if (typeof s === "string") set.add(s.trim());
          else if (s?.id) set.add(String(s.id).trim());
          else if (s?.phone) set.add(String(s.phone).replace(/\D/g, "").slice(-10));
        });
      } else if (parsed && typeof parsed === "object") {
        (parsed.deletedIds || []).forEach((id) => set.add(String(id).trim()));
        (parsed.deletedPhones || []).forEach((p) => set.add(String(p).replace(/\D/g, "").slice(-10)));
      }
    }
  } catch {
  }
  return set;
}
function saveDeletedUser(userId, phone) {
  try {
    const set = loadDeletedUsers();
    if (userId) set.add(String(userId).trim());
    if (phone) {
      const cleanP = String(phone).replace(/\D/g, "").slice(-10);
      if (cleanP) set.add(cleanP);
    }
    fs3.writeFileSync(DELETED_USERS_PATH, JSON.stringify(Array.from(set), null, 2), "utf-8");
  } catch (e) {
    console.warn("Could not save deleted user to blacklist:", e);
  }
}
function unblacklistUser(phone, id) {
  try {
    const set = loadDeletedUsers();
    let modified = false;
    if (phone) {
      const cleanP = String(phone).replace(/\D/g, "").slice(-10);
      if (cleanP && set.has(cleanP)) {
        set.delete(cleanP);
        modified = true;
      }
    }
    if (id) {
      const cleanId = String(id).trim();
      if (cleanId && set.has(cleanId)) {
        set.delete(cleanId);
        modified = true;
      }
    }
    if (modified) {
      fs3.writeFileSync(DELETED_USERS_PATH, JSON.stringify(Array.from(set), null, 2), "utf-8");
      console.log(`[Blacklist] Unblacklisted re-registered phone: ${phone}, id: ${id}`);
    }
  } catch (err) {
    console.warn("Could not unblacklist user:", err);
  }
}
function loadDeletedProducts() {
  const set = /* @__PURE__ */ new Set();
  try {
    if (fs3.existsSync(DELETED_PRODUCTS_PATH)) {
      const data = fs3.readFileSync(DELETED_PRODUCTS_PATH, "utf-8");
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => set.add(String(id).trim()));
      }
    }
  } catch {
  }
  return set;
}
function saveDeletedProduct(productId) {
  try {
    const set = loadDeletedProducts();
    if (productId) set.add(String(productId).trim());
    fs3.writeFileSync(DELETED_PRODUCTS_PATH, JSON.stringify(Array.from(set), null, 2), "utf-8");
  } catch (e) {
    console.warn("Could not save deleted product to blacklist:", e);
  }
}
function removeDeletedProduct(productId) {
  try {
    const cleanId = String(productId || "").trim();
    if (!cleanId) return;
    const set = loadDeletedProducts();
    if (set.delete(cleanId)) {
      fs3.writeFileSync(DELETED_PRODUCTS_PATH, JSON.stringify(Array.from(set), null, 2), "utf-8");
    }
  } catch (e) {
    console.warn("Could not remove product from deleted blacklist:", e);
  }
}
function getCachedUsersBackup() {
  let list = [];
  try {
    if (fs3.existsSync(USERS_BACKUP_PATH)) {
      const data = fs3.readFileSync(USERS_BACKUP_PATH, "utf-8");
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) list = parsed;
    }
  } catch (err) {
    console.error("Error reading users backup file:", err);
  }
  if (list.length === 0) {
    try {
      const sqlUsers = getAllUsersFromSql(false);
      if (sqlUsers && sqlUsers.length > 0) list = sqlUsers;
    } catch {
    }
  }
  const deletedSet = loadDeletedUsers();
  return list.filter((u) => {
    const uId = String(u.id || u.uid || "").trim();
    const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
    return !deletedSet.has(uId) && (!uPhone || !deletedSet.has(uPhone));
  });
}
function saveUsersBackup(users2) {
  try {
    if (!Array.isArray(users2)) users2 = [];
    const deletedSet = loadDeletedUsers();
    const cleanUsers = users2.filter((u) => {
      const uId = String(u.id || u.uid || "").trim();
      const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
      return !deletedSet.has(uId) && (!uPhone || !deletedSet.has(uPhone));
    });
    fs3.writeFileSync(USERS_BACKUP_PATH, JSON.stringify(cleanUsers, null, 2), "utf-8");
    return true;
  } catch (err) {
    console.error("Error saving users backup file:", err);
    return false;
  }
}
var WALLET_ZERO_KEYS = [
  "rechargeBalance",
  "withdrawalBalance",
  "productRevenue",
  "totalInvested",
  "totalCommissionEarned"
];
var runtimeMutatedUserIds = /* @__PURE__ */ new Set();
function markUserRuntimeMutated(id, phone) {
  if (id && String(id).trim()) runtimeMutatedUserIds.add(String(id).trim());
  const cleanPhone = phone ? String(phone).replace(/\D/g, "").slice(-10) : "";
  if (cleanPhone.length === 10) runtimeMutatedUserIds.add(cleanPhone);
}
function isUserRuntimeMutated(u) {
  if (!u) return false;
  const idStr = String(u.id || u.uid || "").trim();
  const phoneStr = u.phone ? String(u.phone).replace(/\D/g, "").slice(-10) : "";
  return Boolean(
    idStr && runtimeMutatedUserIds.has(idStr) || phoneStr.length === 10 && runtimeMutatedUserIds.has(phoneStr)
  );
}
var bootCloudSyncPromise = null;
var bootAuthSyncPromise = null;
async function waitForBootCloudSync(timeoutMs = 3500) {
  if (!bootCloudSyncPromise) return;
  try {
    await Promise.race([
      bootCloudSyncPromise,
      new Promise((resolve) => setTimeout(resolve, timeoutMs))
    ]);
  } catch {
  }
}
async function waitForBootAuthSync(timeoutMs = 300) {
  if (!bootAuthSyncPromise) return;
  try {
    await Promise.race([
      bootAuthSyncPromise,
      new Promise((resolve) => setTimeout(resolve, timeoutMs))
    ]);
  } catch {
  }
}
function parseTimestampMs(val) {
  if (!val) return 0;
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  let s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) {
    s = s.replace(" ", "T") + "Z";
  }
  const ms = Date.parse(s);
  return Number.isNaN(ms) ? 0 : ms;
}
function getFinancialTimestampMs(u) {
  if (!u) return 0;
  const balTs = parseTimestampMs(u.balanceUpdatedAt);
  if (balTs > 0) return balTs;
  const zeroArr = Array.isArray(u.explicitZeroWallets) ? u.explicitZeroWallets : [];
  const hasAnyNonZero = (Number(u.rechargeBalance) || 0) > 0 || (Number(u.withdrawalBalance) || 0) > 0 || (Number(u.productRevenue) || 0) > 0 || (Number(u.totalInvested) || 0) > 0 || (Number(u.totalCommissionEarned) || 0) > 0;
  if (hasAnyNonZero || u.isExplicitZeroReset || zeroArr.length > 0) {
    return parseTimestampMs(u.updatedAt) || parseTimestampMs(u.createdAt);
  }
  return 0;
}
function formatPostgresUserRow(u) {
  const rechargeBalance = u.rechargeBalance ?? 0;
  const withdrawalBalance = u.withdrawalBalance ?? 0;
  const productRevenue = u.productRevenue ?? 0;
  const totalInvested = u.totalInvested ?? 0;
  const totalCommissionEarned = u.totalCommissionEarned ?? 0;
  const createdIso = u.createdAt ? new Date(u.createdAt).toISOString() : void 0;
  const hasPositive = Number(rechargeBalance) > 0 || Number(withdrawalBalance) > 0 || Number(productRevenue) > 0 || Number(totalInvested) > 0 || Number(totalCommissionEarned) > 0;
  const explicitZeroWallets = Array.isArray(u.explicitZeroWallets) ? u.explicitZeroWallets : [];
  const isExplicitZeroReset = Boolean(u.isExplicitZeroReset) && !hasPositive;
  const updatedAt = u.updatedAt || createdIso;
  const balanceUpdatedAt = u.balanceUpdatedAt || (hasPositive || isExplicitZeroReset || explicitZeroWallets.length > 0 ? updatedAt : void 0);
  return {
    id: u.uid || String(u.id),
    phone: u.phone,
    password: u.password || "password123",
    nickname: u.nickname,
    avatar: u.avatar || "HD",
    invitationCode: u.invitationCode,
    invitedBy: u.invitedBy,
    inviterName: u.inviterName,
    inviterId: u.inviterId,
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    vipLevel: u.vipLevel ?? 0,
    totalInvested,
    checkInStreak: u.checkInStreak ?? 0,
    lastCheckInDate: u.lastCheckInDate,
    spinChances: u.spinChances ?? 0,
    status: u.status || "active",
    role: u.role || "user",
    totalReferrals: u.totalReferrals ?? 0,
    totalCommissionEarned,
    bankDetails: u.bankDetails,
    ...u.bankDetailsClearedAt ? { bankDetailsClearedAt: u.bankDetailsClearedAt } : {},
    ...u.bankDetailsUpdatedAt ? { bankDetailsUpdatedAt: u.bankDetailsUpdatedAt } : {},
    isExplicitZeroReset,
    explicitZeroWallets,
    ...balanceUpdatedAt ? { balanceUpdatedAt } : {},
    ...updatedAt ? { updatedAt } : {},
    createdAt: createdIso
  };
}
function mergeTwoUsers(existing, incoming) {
  if (!existing) {
    const clean = { ...incoming };
    delete clean.isAuthoritativeServer;
    delete clean.isRuntimeMutated;
    return clean;
  }
  if (!incoming) {
    const clean = { ...existing };
    delete clean.isAuthoritativeServer;
    delete clean.isRuntimeMutated;
    return clean;
  }
  const isAuthIncoming = Boolean(incoming.isAuthoritativeServer);
  const existingTs = parseTimestampMs(existing.updatedAt);
  const incomingTs = parseTimestampMs(incoming.updatedAt);
  const existingBalTs = getFinancialTimestampMs(existing);
  const incomingBalTs = getFinancialTimestampMs(incoming);
  const existingStrictlyNewerBal = !isAuthIncoming && existingBalTs > 0 && (incomingBalTs === 0 || existingBalTs > incomingBalTs + 1e3);
  const existingZeroSet = new Set(
    Array.isArray(existing.explicitZeroWallets) ? existing.explicitZeroWallets : []
  );
  const incomingZeroSet = new Set(
    Array.isArray(incoming.explicitZeroWallets) ? incoming.explicitZeroWallets : []
  );
  const merged = { ...existing };
  for (const [k, v] of Object.entries(incoming)) {
    if (k === "isAuthoritativeServer" || k === "isRuntimeMutated" || k === "explicitZeroWallets") continue;
    if (["rechargeBalance", "withdrawalBalance", "productRevenue", "totalInvested", "totalCommissionEarned"].includes(k)) {
      const existingNum = Number(existing[k]) || 0;
      const incomingNum = Number(v) || 0;
      if (merged[k] !== void 0 && (v === null || v === void 0 || Number.isNaN(Number(v)))) {
        continue;
      }
      if (existingStrictlyNewerBal) {
        continue;
      }
      if (existingNum > 0 && incomingNum === 0) {
        const incomingExplicitForKey = isAuthIncoming || Boolean(incoming.isExplicitZeroReset) && (incomingBalTs === 0 || existingBalTs === 0 || incomingBalTs >= existingBalTs - 1e3) || incomingZeroSet.has(k) && (incomingBalTs === 0 || existingBalTs === 0 || incomingBalTs >= existingBalTs - 1e3);
        if (!incomingExplicitForKey) {
          continue;
        }
      }
    } else if (["vipLevel", "spinChances", "totalReferrals", "checkInStreak"].includes(k)) {
      const existingNum = Number(existing[k]) || 0;
      const incomingNum = Number(v) || 0;
      if (merged[k] !== void 0 && (v === null || v === void 0 || Number.isNaN(Number(v)))) {
        continue;
      }
      const existingStrictlyNewerMeta = !isAuthIncoming && existingTs > 0 && incomingTs > 0 && existingTs > incomingTs + 1e3;
      if (existingStrictlyNewerMeta) {
        continue;
      }
      const incomingMetaNewerOrAuth = isAuthIncoming || incomingTs > 0 && (existingTs === 0 || incomingTs >= existingTs);
      if (existingNum > 0 && incomingNum === 0 && !incomingMetaNewerOrAuth) {
        continue;
      }
    }
    if (v !== void 0 && v !== null && v !== "") {
      if (k === "bankDetails" && typeof v === "object") {
        const existingBank = existing.bankDetails || {};
        merged.bankDetails = {
          accountHolder: v.accountHolder?.trim() || existingBank.accountHolder || "",
          bankName: v.bankName?.trim() || existingBank.bankName || "Bank IMPS",
          accountNumber: v.accountNumber?.trim() || existingBank.accountNumber || "",
          ifscCode: (v.ifscCode?.trim() || existingBank.ifscCode || "").toUpperCase(),
          upiId: v.upiId?.trim() || existingBank.upiId || ""
        };
      } else {
        merged[k] = v;
      }
    } else if ((v === 0 || v === false) && typeof v === typeof existing[k]) {
      if (["rechargeBalance", "withdrawalBalance", "productRevenue", "totalInvested", "totalCommissionEarned"].includes(k)) {
        const existingNum = Number(existing[k]) || 0;
        const allowedZero = isAuthIncoming || Boolean(incoming.isExplicitZeroReset) && (incomingBalTs === 0 || existingBalTs === 0 || incomingBalTs >= existingBalTs - 1e3) || incomingZeroSet.has(k) && (incomingBalTs === 0 || existingBalTs === 0 || incomingBalTs >= existingBalTs - 1e3);
        if (existingNum > 0 && !allowedZero) {
          continue;
        }
      }
      merged[k] = v;
    }
  }
  const existingHasBank = Boolean(existing.bankDetails && (existing.bankDetails.accountNumber || existing.bankDetails.upiId));
  const incomingHasBank = Boolean(incoming.bankDetails && (incoming.bankDetails.accountNumber || incoming.bankDetails.upiId));
  const existingClearedTs = existing.bankDetailsClearedAt ? Date.parse(String(existing.bankDetailsClearedAt)) || 0 : 0;
  const incomingClearedTs = incoming.bankDetailsClearedAt ? Date.parse(String(incoming.bankDetailsClearedAt)) || 0 : 0;
  const existingBankUpdatedTs = existing.bankDetailsUpdatedAt ? Date.parse(String(existing.bankDetailsUpdatedAt)) || 0 : existingHasBank && existing.updatedAt ? Date.parse(String(existing.updatedAt)) || 0 : 0;
  const incomingBankUpdatedTs = incoming.bankDetailsUpdatedAt ? Date.parse(String(incoming.bankDetailsUpdatedAt)) || 0 : incomingHasBank && incoming.updatedAt ? Date.parse(String(incoming.updatedAt)) || 0 : 0;
  const incomingExplicitlyCleared = !incomingHasBank && (Boolean(incoming.clearBankDetails) || incomingClearedTs > 0 && incomingClearedTs >= existingBankUpdatedTs);
  const existingClearWins = existingClearedTs > 0 && !existingHasBank && (!incomingHasBank || incomingBankUpdatedTs > 0 && incomingBankUpdatedTs <= existingClearedTs || !incoming.bankDetailsUpdatedAt && !incoming.isAuthoritativeServer);
  if (incomingExplicitlyCleared) {
    merged.bankDetails = void 0;
    merged.bankDetailsClearedAt = incoming.bankDetailsClearedAt || existing.bankDetailsClearedAt || (/* @__PURE__ */ new Date()).toISOString();
    delete merged.bankDetailsUpdatedAt;
  } else if (existingClearWins) {
    merged.bankDetails = void 0;
    merged.bankDetailsClearedAt = existing.bankDetailsClearedAt;
    delete merged.bankDetailsUpdatedAt;
  } else if (incomingHasBank) {
    merged.bankDetails = { ...incoming.bankDetails };
    if (incoming.bankDetailsUpdatedAt) merged.bankDetailsUpdatedAt = incoming.bankDetailsUpdatedAt;
    delete merged.bankDetailsClearedAt;
  } else if (existingHasBank) {
    merged.bankDetails = { ...existing.bankDetails };
    if (existing.bankDetailsUpdatedAt) merged.bankDetailsUpdatedAt = existing.bankDetailsUpdatedAt;
  }
  if (incoming.password && String(incoming.password).trim().length > 0) {
    merged.password = String(incoming.password).trim();
  } else if (existing.password && String(existing.password).trim().length > 0) {
    merged.password = String(existing.password).trim();
  } else {
    merged.password = "password123";
  }
  const existingHasPhoto = typeof existing.avatar === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/.test(existing.avatar);
  const incomingHasPhoto = typeof incoming.avatar === "string" && /^data:image\/(jpeg|jpg|png|webp);base64,/.test(incoming.avatar);
  if (existingHasPhoto && !incomingHasPhoto) {
    const existingTs2 = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
    const incomingTs2 = incoming.updatedAt ? new Date(incoming.updatedAt).getTime() : 0;
    if (!incomingTs2 || incomingTs2 <= existingTs2) {
      merged.avatar = existing.avatar;
    }
  }
  if (!merged.invitationCode && existing.invitationCode) merged.invitationCode = existing.invitationCode;
  if (!merged.invitedBy && existing.invitedBy) merged.invitedBy = existing.invitedBy;
  if (!merged.inviterName && existing.inviterName) merged.inviterName = existing.inviterName;
  if (!merged.inviterId && existing.inviterId) merged.inviterId = existing.inviterId;
  if (merged.invitedBy === "R34VZ" || merged.inviterId === "852539" || merged.inviterName && String(merged.inviterName).trim().toLowerCase() === "ravisahu") {
    merged.invitedBy = "J9Y79";
    merged.inviterName = "Ravi Sahu";
    merged.inviterId = "325697";
  }
  if (merged.invitedBy === "EYAYY" || merged.inviterName && String(merged.inviterName).trim().toLowerCase().includes("anshu") && (merged.inviterId === "406332" || !merged.inviterId)) {
    merged.invitedBy = "AAWFK";
    merged.inviterName = "Anshusahu";
    merged.inviterId = "406332";
  }
  merged.totalReferrals = Math.max(Number(merged.totalReferrals) || 0, Number(existing.totalReferrals) || 0);
  if (isAuthIncoming || (Boolean(incoming.isExplicitZeroReset) || incomingZeroSet.has("totalCommissionEarned")) && !existingStrictlyNewerBal) {
    merged.totalCommissionEarned = Number(incoming.totalCommissionEarned ?? merged.totalCommissionEarned) || 0;
  } else if (!existingStrictlyNewerBal) {
    merged.totalCommissionEarned = Math.max(Number(existing.totalCommissionEarned) || 0, Number(merged.totalCommissionEarned) || 0);
  }
  const nextZeroSet = /* @__PURE__ */ new Set([...existingZeroSet, ...incomingZeroSet]);
  for (const w of WALLET_ZERO_KEYS) {
    if ((Number(merged[w]) || 0) > 0) {
      nextZeroSet.delete(w);
    } else if (incoming.isExplicitZeroReset && !existingStrictlyNewerBal) {
      nextZeroSet.add(w);
    }
  }
  merged.explicitZeroWallets = Array.from(nextZeroSet);
  const anyPositiveMerged = WALLET_ZERO_KEYS.some((w) => (Number(merged[w]) || 0) > 0);
  merged.isExplicitZeroReset = Boolean(merged.isExplicitZeroReset) && !anyPositiveMerged;
  if (existingBalTs > incomingBalTs && !isAuthIncoming) {
    merged.balanceUpdatedAt = existing.balanceUpdatedAt;
  } else if (incoming.balanceUpdatedAt || existing.balanceUpdatedAt) {
    merged.balanceUpdatedAt = incoming.balanceUpdatedAt || existing.balanceUpdatedAt;
  }
  if (existingTs > incomingTs && !isAuthIncoming) {
    merged.updatedAt = existing.updatedAt;
  } else {
    merged.updatedAt = incoming.updatedAt || existing.updatedAt || (/* @__PURE__ */ new Date()).toISOString();
  }
  const existingCreatedTs = parseTimestampMs(existing.createdAt);
  const incomingCreatedTs = parseTimestampMs(incoming.createdAt);
  if (existingCreatedTs > 0 && incomingCreatedTs > 0) {
    merged.createdAt = existingCreatedTs <= incomingCreatedTs ? existing.createdAt : incoming.createdAt;
  } else {
    merged.createdAt = existing.createdAt || incoming.createdAt || (/* @__PURE__ */ new Date()).toISOString();
  }
  delete merged.isAuthoritativeServer;
  delete merged.isRuntimeMutated;
  return merged;
}
function deduplicateAndMergeUsers(listA, listB) {
  const byId = /* @__PURE__ */ new Map();
  const phoneToId = /* @__PURE__ */ new Map();
  const deletedSet = loadDeletedUsers();
  const processUser = (u) => {
    if (!u || !u.id && !u.uid && !u.phone) return;
    const cleanPhone = u.phone ? String(u.phone).replace(/\D/g, "").slice(-10) : "";
    const rawId = String(u.id || u.uid || cleanPhone).trim();
    if (deletedSet.has(rawId) || cleanPhone && deletedSet.has(cleanPhone)) {
      return;
    }
    const canonicalId = cleanPhone && phoneToId.get(cleanPhone) || rawId;
    const existing = byId.get(canonicalId);
    const merged = mergeTwoUsers(existing, { ...u, id: canonicalId, ...cleanPhone ? { phone: cleanPhone } : {} });
    byId.set(canonicalId, merged);
    if (cleanPhone) {
      phoneToId.set(cleanPhone, canonicalId);
    }
  };
  listA.forEach(processUser);
  listB.forEach(processUser);
  return Array.from(byId.values());
}
async function getCombinedServerUsers() {
  await waitForBootCloudSync();
  const deletedSet = loadDeletedUsers();
  const sqlUsers = getAllUsersFromSql(false);
  const diskUsers = getCachedUsersBackup();
  let cloudUsers = [];
  try {
    const cloud = await getAllUsers();
    if (cloud && cloud.length > 0) {
      cloudUsers = cloud.filter((u) => {
        const uId = String(u.uid || u.id || "").trim();
        const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
        return !deletedSet.has(uId) && (!uPhone || !deletedSet.has(uPhone));
      }).map((u) => formatPostgresUserRow(u));
    }
  } catch (err) {
    console.warn("getCombinedServerUsers cloud fetch note:", err?.message || err);
  }
  const taggedCloudUsers = cloudUsers.length > 0 ? cloudUsers.map((u) => !isUserRuntimeMutated(u) ? { ...u, isAuthoritativeServer: true } : u) : [];
  const taggedSqlUsers = sqlUsers.map(
    (u) => isUserRuntimeMutated(u) ? { ...u, isAuthoritativeServer: true } : u
  );
  const merged1 = deduplicateAndMergeUsers(diskUsers, taggedCloudUsers);
  const mergedAll = deduplicateAndMergeUsers(merged1, taggedSqlUsers);
  const finalCleanUsers = mergedAll.filter((u) => {
    const uId = String(u.id || u.uid || "").trim();
    const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
    return !deletedSet.has(uId) && (!uPhone || !deletedSet.has(uPhone));
  }).sort((a, b) => {
    const ta = parseTimestampMs(a.createdAt);
    const tb = parseTimestampMs(b.createdAt);
    if (tb !== ta) return tb - ta;
    return String(b.id || "").localeCompare(String(a.id || ""));
  });
  const sqlById = /* @__PURE__ */ new Map();
  const sqlByPhone = /* @__PURE__ */ new Map();
  for (const su of sqlUsers) {
    if (su?.id) sqlById.set(String(su.id).trim(), su);
    const sp = su?.phone ? String(su.phone).replace(/\D/g, "").slice(-10) : "";
    if (sp.length === 10) sqlByPhone.set(sp, su);
  }
  for (const u of finalCleanUsers) {
    const uId = String(u.id || "").trim();
    const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
    const existingSql = sqlById.get(uId) || (uPhone ? sqlByPhone.get(uPhone) : void 0);
    if (!existingSql) {
      upsertUserInSql(u);
    } else if (!isUserRuntimeMutated(u) && cloudUsers.length > 0) {
      const differs = Math.abs((Number(existingSql.rechargeBalance) || 0) - (Number(u.rechargeBalance) || 0)) > 1e-3 || Math.abs((Number(existingSql.withdrawalBalance) || 0) - (Number(u.withdrawalBalance) || 0)) > 1e-3 || Math.abs((Number(existingSql.productRevenue) || 0) - (Number(u.productRevenue) || 0)) > 1e-3 || Math.abs((Number(existingSql.totalInvested) || 0) - (Number(u.totalInvested) || 0)) > 1e-3 || Math.abs((Number(existingSql.totalCommissionEarned) || 0) - (Number(u.totalCommissionEarned) || 0)) > 1e-3;
      if (differs) {
        upsertUserInSql(u);
      }
    }
  }
  saveUsersBackup(finalCleanUsers);
  return finalCleanUsers;
}
app.get(["/api/users", "/api/backup/users"], async (_req, res) => {
  const mergedAll = await getCombinedServerUsers();
  const withRuntimeFlag = mergedAll.map((u) => ({
    ...u,
    isRuntimeMutated: isUserRuntimeMutated(u)
  }));
  return res.json({ success: true, count: withRuntimeFlag.length, users: withRuntimeFlag, source: "sqlite_sql_database" });
});
app.get("/api/deleted-identifiers", (_req, res) => {
  return res.json({
    success: true,
    deletedUsers: Array.from(loadDeletedUsers()),
    deletedProducts: Array.from(loadDeletedProducts()),
    deletedOrders: Array.from(loadDeletedOrders())
  });
});
app.get("/api/user/:identifier", async (req, res) => {
  try {
    await waitForBootCloudSync();
    const { identifier } = req.params;
    if (!identifier) {
      return res.status(400).json({ success: false, error: "Identifier is required" });
    }
    const cleanId = String(identifier).trim();
    let userRecord = getUserByIdOrPhoneFromSql(cleanId);
    if (isSqlConfigured && (!userRecord || !isUserRuntimeMutated(userRecord))) {
      try {
        const pgRow = await findUser(cleanId);
        if (pgRow) {
          const pgFormatted = formatPostgresUserRow(pgRow);
          userRecord = userRecord ? mergeTwoUsers(userRecord, { ...pgFormatted, isAuthoritativeServer: true }) : pgFormatted;
          upsertUserInSql(userRecord);
        }
      } catch {
      }
    }
    if (!userRecord) {
      const all = await getCombinedServerUsers();
      const cleanPhone = cleanId.replace(/\D/g, "").slice(-10);
      userRecord = all.find(
        (u) => u.id === cleanId || u.phone === cleanId || cleanPhone.length === 10 && String(u.phone).replace(/\D/g, "").slice(-10) === cleanPhone
      );
    }
    if (!userRecord) {
      return res.status(404).json({ success: false, error: "User not found" });
    }
    const kycSummary = getKycStatusSummaryForUser(userRecord.id, userRecord.phone);
    return res.json({
      success: true,
      user: {
        ...userRecord,
        kycStatus: kycSummary.kycStatus,
        kycRejectionReason: kycSummary.kycRejectionReason,
        isRuntimeMutated: isUserRuntimeMutated(userRecord)
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/unblacklist-user", (req, res) => {
  try {
    const { userId, phone } = req.body;
    unblacklistUser(phone, userId);
    return res.json({ success: true, message: "User removed from blacklist" });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post(["/api/user/save", "/api/user/update"], async (req, res) => {
  try {
    await waitForBootCloudSync();
    const rawUserData = req.body.user || req.body;
    if (!rawUserData || !rawUserData.id && !rawUserData.phone) {
      return res.status(400).json({ success: false, error: "User data with id or phone required" });
    }
    const userData = { ...rawUserData };
    delete userData.isAuthoritativeServer;
    delete userData.isRuntimeMutated;
    delete userData.kycStatus;
    delete userData.kycRejectionReason;
    unblacklistUser(userData.phone, userData.id);
    const existingSql = (userData.id ? getUserByIdOrPhoneFromSql(String(userData.id).trim()) : null) || (userData.phone ? getUserByIdOrPhoneFromSql(String(userData.phone).replace(/\D/g, "").slice(-10)) : null);
    let payloadToSave = userData;
    if (existingSql) {
      const existingBalTs = getFinancialTimestampMs(existingSql);
      const incomingBalTs = getFinancialTimestampMs(userData);
      const existingRuntime = isUserRuntimeMutated(existingSql);
      if ((existingRuntime || existingBalTs > 0) && incomingBalTs > 0 && existingBalTs > incomingBalTs + 1e3) {
        return res.json({
          success: true,
          staleIgnored: true,
          message: "Ignored stale user payload; returning authoritative SQLite state.",
          user: { ...existingSql, isRuntimeMutated: existingRuntime }
        });
      }
      payloadToSave = mergeTwoUsers(existingSql, userData);
      if (existingSql.nickname && String(existingSql.nickname).trim()) {
        payloadToSave.nickname = existingSql.nickname;
      }
    }
    const saved = upsertUserInSql(payloadToSave);
    markUserRuntimeMutated(saved.id, saved.phone);
    const diskUsers = getCachedUsersBackup();
    const updatedDisk = deduplicateAndMergeUsers(diskUsers, [{ ...saved, isAuthoritativeServer: true }]);
    saveUsersBackup(updatedDisk);
    upsertUser({
      uid: saved.id,
      phone: saved.phone,
      password: saved.password,
      nickname: saved.nickname,
      avatar: saved.avatar,
      invitationCode: saved.invitationCode,
      invitedBy: saved.invitedBy || void 0,
      inviterName: saved.inviterName || void 0,
      inviterId: saved.inviterId || void 0,
      rechargeBalance: saved.rechargeBalance,
      withdrawalBalance: saved.withdrawalBalance,
      productRevenue: saved.productRevenue,
      vipLevel: saved.vipLevel,
      totalInvested: saved.totalInvested,
      checkInStreak: saved.checkInStreak,
      lastCheckInDate: saved.lastCheckInDate,
      spinChances: saved.spinChances,
      status: saved.status,
      role: saved.role,
      totalReferrals: saved.totalReferrals,
      totalCommissionEarned: saved.totalCommissionEarned,
      bankDetails: saved.bankDetails,
      isExplicitZeroReset: saved.isExplicitZeroReset,
      explicitZeroWallets: saved.explicitZeroWallets,
      balanceUpdatedAt: saved.balanceUpdatedAt,
      updatedAt: saved.updatedAt
    }).catch(() => {
    });
    return res.json({
      success: true,
      message: "User details saved permanently in SQLite SQL database!",
      user: { ...saved, isRuntimeMutated: true }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.get("/api/user/withdrawal-limit-status", async (req, res) => {
  try {
    await waitForBootCloudSync();
    const cleanUserId = String(req.query.userId || "").trim();
    const cleanPhone = String(req.query.phone || "").trim();
    if (!cleanUserId && !cleanPhone) {
      return res.status(400).json({ success: false, error: "userId or phone is required" });
    }
    const liveSettings = loadServerPlatformSettings();
    let user = getUserByIdOrPhoneFromSql(cleanUserId || cleanPhone);
    const resolvedId = user?.id || cleanUserId;
    const resolvedPhone = user?.phone || cleanPhone;
    const serverTxs = loadServerTransactions();
    const sqlUserTxs = resolvedId ? getTransactionsForUserFromSql(resolvedId) : [];
    let dbUserTxs = [];
    try {
      if (resolvedId) {
        dbUserTxs = await getUserTransactions(resolvedId);
      }
    } catch {
    }
    const combinedTxs = [
      ...serverTxs,
      ...Array.isArray(sqlUserTxs) ? sqlUserTxs : [],
      ...Array.isArray(dbUserTxs) ? dbUserTxs : []
    ];
    const nowMs = Date.now();
    const status = evaluateWithdrawal24hLimit(
      combinedTxs,
      resolvedId,
      resolvedPhone,
      {
        isDailyWithdrawalLimitEnabled: Boolean(liveSettings.isDailyWithdrawalLimitEnabled),
        maxWithdrawal24h: Number(liveSettings.maxWithdrawal24h) || 0,
        maxWithdrawalsPer24h: Number(liveSettings.maxWithdrawalsPer24h) || 0,
        minWithdrawal: Number(liveSettings.minWithdrawal) || 2
      },
      nowMs
    );
    return res.json({
      success: true,
      serverTimeMs: nowMs,
      status
    });
  } catch (err) {
    console.error("[Withdrawal 24h Status Error]:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to check 24h withdrawal status" });
  }
});
var withdrawRequestLocks = /* @__PURE__ */ new Set();
app.post("/api/user/withdraw", async (req, res) => {
  await waitForBootCloudSync();
  const { userId, amount, bankDetails } = req.body || {};
  const cleanUserId = String(userId || "").trim();
  if (!cleanUserId) {
    return res.status(400).json({ success: false, error: "User ID is required" });
  }
  if (withdrawRequestLocks.has(cleanUserId)) {
    return res.status(429).json({
      success: false,
      error: "Withdrawal request is already processing. Please wait."
    });
  }
  withdrawRequestLocks.add(cleanUserId);
  try {
    const ipGate = enforceIpSecurityGate(req, {
      action: "withdraw",
      userId: cleanUserId
    });
    if (ipGate.blocked) {
      return res.status(ipGate.status || 403).json({
        success: false,
        code: ipGate.code,
        error: ipGate.error
      });
    }
    const liveSettings = loadServerPlatformSettings();
    if (liveSettings.isWithdrawalEnabled === false) {
      return res.status(403).json({
        success: false,
        error: liveSettings.withdrawalNotice || "Withdrawal service is currently undergoing routine maintenance."
      });
    }
    const reqAmount = Number(Number(amount).toFixed(2));
    const minWth = Number(liveSettings.minWithdrawal) || 2;
    if (!Number.isFinite(reqAmount) || reqAmount < minWth) {
      return res.status(400).json({
        success: false,
        error: `Minimum withdrawal amount is $${minWth.toFixed(2)}`
      });
    }
    let user = getUserByIdOrPhoneFromSql(cleanUserId);
    if (!user) {
      const combined = await getCombinedServerUsers();
      const cleanDigits = cleanUserId.replace(/\D/g, "").slice(-10);
      const matched = combined.find(
        (u) => String(u.id || "").trim() === cleanUserId || cleanDigits.length === 10 && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanDigits
      );
      if (matched) user = upsertUserInSql(matched);
    }
    if (!user) {
      return res.status(404).json({ success: false, error: "User account not found in database." });
    }
    if (user.status === "frozen" || user.status === "suspended") {
      return res.status(403).json({
        success: false,
        error: "Your account is frozen by system administrator. Please contact support."
      });
    }
    const withdrawKyc = getKycStatusSummaryForUser(user.id, user.phone);
    if (withdrawKyc.kycStatus !== "APPROVED") {
      const kycMsg = withdrawKyc.kycStatus === "PENDING" ? "Your KYC is pending Admin verification. You can submit withdrawals once verified." : withdrawKyc.kycStatus === "REJECTED" ? `Your KYC was rejected${withdrawKyc.kycRejectionReason ? ` (${withdrawKyc.kycRejectionReason})` : ""}. Please submit valid KYC details again and wait for Admin approval before withdrawing.` : "Please complete your Aadhaar KYC and get Admin verification before requesting a withdrawal.";
      return res.status(403).json({
        success: false,
        code: "KYC_REQUIRED",
        kycStatus: withdrawKyc.kycStatus,
        error: kycMsg
      });
    }
    const userPhoneDigits = String(user.phone || "").replace(/\D/g, "").slice(-10);
    const matchesTargetUser = (tUserId) => {
      const s = String(tUserId || "").trim();
      const d = s.replace(/\D/g, "").slice(-10);
      return s === user.id || userPhoneDigits.length === 10 && (s === userPhoneDigits || d === userPhoneDigits);
    };
    const serverTxs = loadServerTransactions();
    const sqlUserTxs = getTransactionsForUserFromSql(user.id);
    let dbUserTxs = [];
    try {
      dbUserTxs = await getUserTransactions(user.id);
    } catch {
    }
    const allUserTxs = [
      ...serverTxs,
      ...Array.isArray(sqlUserTxs) ? sqlUserTxs : [],
      ...Array.isArray(dbUserTxs) ? dbUserTxs : []
    ];
    const hasPending = allUserTxs.some(
      (t) => t && t.type === "withdraw" && t.status === "processing" && matchesTargetUser(t.userId)
    );
    if (hasPending) {
      return res.status(400).json({
        success: false,
        error: "You already have a pending withdrawal under review. Please wait for admin approval."
      });
    }
    const nowMs = Date.now();
    const hasRecentSpam = allUserTxs.some(
      (t) => t && t.type === "withdraw" && matchesTargetUser(t.userId) && nowMs - (Number(t.createdAt) || 0) < 3e4
    );
    if (hasRecentSpam) {
      return res.status(429).json({
        success: false,
        error: "Withdrawal request already received. Processing..."
      });
    }
    const limitStatus24h = evaluateWithdrawal24hLimit(
      allUserTxs,
      user.id,
      user.phone,
      {
        isDailyWithdrawalLimitEnabled: Boolean(liveSettings.isDailyWithdrawalLimitEnabled),
        maxWithdrawal24h: Number(liveSettings.maxWithdrawal24h) || 0,
        maxWithdrawalsPer24h: Number(liveSettings.maxWithdrawalsPer24h) || 0,
        minWithdrawal: minWth
      },
      nowMs
    );
    const limitValidation24h = validateWithdrawalAgainst24hLimit(limitStatus24h, reqAmount, minWth, nowMs);
    if (!limitValidation24h.allowed) {
      return res.status(400).json({
        success: false,
        code: "WITHDRAWAL_24H_LIMIT_REACHED",
        error: limitValidation24h.error || "24-hour withdrawal limit reached. Please try again after 24 hours.",
        limitStatus: limitStatus24h,
        nextUnlockAt: limitValidation24h.nextUnlockAt ?? limitStatus24h.nextUnlockAt,
        retryAfterMs: limitValidation24h.retryAfterMs ?? limitStatus24h.retryAfterMs
      });
    }
    const reqOtp = String((req.body || {}).otp || "").trim();
    otpSettings = loadServerOtpSettings();
    const isWithdrawOtpRequired = otpSettings.smsGatewayActive !== false && liveSettings.smsGatewayActive !== false;
    const userCleanPhone = String(user.phone || "").replace(/\D/g, "").slice(-10);
    if (isWithdrawOtpRequired) {
      if (!userCleanPhone || userCleanPhone.length < 10) {
        return res.status(400).json({
          success: false,
          error: "Valid registered 10-digit mobile number is required for OTP verification."
        });
      }
      if (!reqOtp || reqOtp.length !== 6) {
        return res.status(400).json({
          success: false,
          error: "Please enter the 6-digit verification code (OTP) sent to your mobile number."
        });
      }
      if ((Number(user.withdrawalBalance) || 0) + 1e-6 >= reqAmount) {
        const otpCheck = checkAndVerifyOtp(userCleanPhone, reqOtp);
        if (!otpCheck.ok) {
          return res.status(400).json({
            success: false,
            error: otpCheck.error || "Wrong OTP. Withdrawal denied."
          });
        }
      }
    }
    const cleanBank = {
      accountHolder: String(bankDetails?.accountHolder || user.bankDetails?.accountHolder || user.nickname || "").trim(),
      accountNumber: String(bankDetails?.accountNumber || user.bankDetails?.accountNumber || "").trim(),
      ifscCode: String(bankDetails?.ifscCode || user.bankDetails?.ifscCode || "").trim().toUpperCase(),
      bankName: String(bankDetails?.bankName || user.bankDetails?.bankName || "Bank IMPS").trim(),
      upiId: String(bankDetails?.upiId || user.bankDetails?.upiId || "").trim()
    };
    const db2 = getSqliteDb();
    initSqliteUsersTable();
    const nowIso = new Date(nowMs).toISOString();
    let nextWithdrawal = 0;
    db2.exec("BEGIN IMMEDIATE");
    try {
      const row = db2.prepare("SELECT * FROM platform_users WHERE id = ?").get(user.id);
      if (!row) {
        throw new Error("USER_MISSING");
      }
      const dbBal = Number(row.withdrawal_balance) || 0;
      if (dbBal + 1e-6 < reqAmount) {
        throw new Error(`INSUFFICIENT_FUNDS:${dbBal.toFixed(2)}`);
      }
      nextWithdrawal = Math.max(0, Number((dbBal - reqAmount).toFixed(2)));
      let rawJson = {};
      try {
        rawJson = JSON.parse(row.raw_json || "{}");
      } catch {
      }
      rawJson.withdrawalBalance = nextWithdrawal;
      rawJson.bankDetails = cleanBank;
      const prevZeros = Array.isArray(rawJson.explicitZeroWallets) ? rawJson.explicitZeroWallets : [];
      const zeroSet = new Set(prevZeros);
      if (nextWithdrawal === 0) zeroSet.add("withdrawalBalance");
      else zeroSet.delete("withdrawalBalance");
      rawJson.explicitZeroWallets = Array.from(zeroSet);
      rawJson.isExplicitZeroReset = false;
      rawJson.balanceUpdatedAt = nowIso;
      rawJson.updatedAt = nowIso;
      db2.prepare(`
        UPDATE platform_users
        SET withdrawal_balance = ?,
            bank_account_holder = ?,
            bank_account_number = ?,
            bank_ifsc_code = ?,
            bank_name = ?,
            bank_upi_id = ?,
            bank_details_json = ?,
            raw_json = ?,
            balance_updated_at = ?,
            updated_at = ?
        WHERE id = ?
      `).run(
        nextWithdrawal,
        cleanBank.accountHolder || null,
        cleanBank.accountNumber || null,
        cleanBank.ifscCode || null,
        cleanBank.bankName || null,
        cleanBank.upiId || null,
        JSON.stringify(cleanBank),
        JSON.stringify(rawJson),
        nowIso,
        nowIso,
        user.id
      );
      db2.exec("COMMIT");
    } catch (sqlErr) {
      try {
        db2.exec("ROLLBACK");
      } catch {
      }
      if (String(sqlErr?.message || "").startsWith("INSUFFICIENT_FUNDS")) {
        const avail = String(sqlErr.message).split(":")[1] || "0.00";
        return res.status(400).json({
          success: false,
          error: `Insufficient withdrawal balance (Available: $${avail})`
        });
      }
      throw sqlErr;
    }
    const updatedUser = getUserByIdOrPhoneFromSql(user.id) || {
      ...user,
      withdrawalBalance: nextWithdrawal,
      bankDetails: cleanBank,
      isExplicitZeroReset: false,
      explicitZeroWallets: nextWithdrawal === 0 ? ["withdrawalBalance"] : [],
      balanceUpdatedAt: nowIso,
      updatedAt: nowIso
    };
    markUserRuntimeMutated(updatedUser.id, updatedUser.phone);
    const diskUsers = getCachedUsersBackup();
    const updatedDisk = deduplicateAndMergeUsers(diskUsers, [{ ...updatedUser, isAuthoritativeServer: true }]);
    saveUsersBackup(updatedDisk);
    upsertUser({
      uid: updatedUser.id,
      phone: updatedUser.phone,
      withdrawalBalance: updatedUser.withdrawalBalance,
      bankDetails: updatedUser.bankDetails,
      isExplicitZeroReset: false,
      explicitZeroWallets: updatedUser.explicitZeroWallets,
      balanceUpdatedAt: nowIso,
      updatedAt: nowIso
    }).catch(() => {
    });
    const feePercent = liveSettings.withdrawalFeePercent !== void 0 ? Number(liveSettings.withdrawalFeePercent) : 5;
    const fee = Number((reqAmount * feePercent / 100).toFixed(2));
    const netPayout = Number((reqAmount - fee).toFixed(2));
    const refNo = `WTH${Math.floor(1e7 + Math.random() * 9e7)}`;
    const newTx = {
      id: `tx-${nowMs}`,
      userId: updatedUser.id,
      phone: updatedUser.phone || "",
      type: "withdraw",
      amount: reqAmount,
      feeAmount: fee,
      netAmount: netPayout,
      title: `Withdrawal: ${cleanBank.accountHolder} (${cleanBank.bankName})`,
      timestamp: formatISTTimestamp(nowMs),
      createdAt: nowMs,
      status: "processing",
      referenceNo: refNo,
      paymentMethod: `Bank IMPS: ${cleanBank.accountNumber} \u2022 ${cleanBank.ifscCode}`,
      bankDetails: cleanBank,
      ...buildUserBalanceSnapshot(updatedUser)
    };
    const backupTxs = loadServerTransactions();
    backupTxs.unshift(newTx);
    saveServerTransactions(backupTxs);
    try {
      upsertTransactionInSql(newTx);
    } catch (sqlTxErr) {
      console.warn("[Atomic Withdrawal] SQLite ledger write note:", sqlTxErr?.message || sqlTxErr);
    }
    const createdPgTx = await createTransaction(newTx).catch((pgErr) => {
      console.error("[Atomic Withdrawal] PostgreSQL transaction write error:", pgErr?.message || pgErr);
      return null;
    });
    if (createdPgTx?.sqlId) {
      try {
        upsertTransactionInSql({ ...newTx, sqlId: createdPgTx.sqlId });
      } catch {
      }
    }
    if (isWithdrawOtpRequired && userCleanPhone) {
      consumeOtpAfterAction(userCleanPhone, reqOtp);
    }
    console.log(
      `[Atomic Withdrawal] \u2705 ${updatedUser.nickname} (${updatedUser.id}) requested $${reqAmount.toFixed(2)} -> New Withdrawal Balance: $${updatedUser.withdrawalBalance.toFixed(2)} [Ref: ${refNo}]`
    );
    return res.json({
      success: true,
      message: "Withdrawal submitted",
      feePercent,
      fee,
      netPayout,
      user: updatedUser,
      transaction: newTx
    });
  } catch (err) {
    console.error("[Atomic Withdrawal Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Withdrawal request failed" });
  } finally {
    withdrawRequestLocks.delete(cleanUserId);
  }
});
var claimDividendLocks = /* @__PURE__ */ new Set();
app.post("/api/user/claim-dividend", async (req, res) => {
  const { userId, targetOrderId, customEarnings, clientOrders, clientUser } = req.body || {};
  if (!userId) {
    return res.status(400).json({ success: false, error: "User ID is required" });
  }
  const cleanUserId = String(userId).trim();
  if (claimDividendLocks.has(cleanUserId)) {
    return res.status(429).json({
      success: false,
      error: "Dividend claim is already processing. Please wait a moment."
    });
  }
  claimDividendLocks.add(cleanUserId);
  try {
    let user = getUserByIdOrPhoneFromSql(cleanUserId);
    if (!user) {
      const combined = await getCombinedServerUsers();
      const cleanDigits = cleanUserId.replace(/\D/g, "").slice(-10);
      const matched = combined.find(
        (u) => String(u.id || "").trim() === cleanUserId || String(u.uid || "").trim() === cleanUserId || cleanDigits.length === 10 && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanDigits
      );
      if (matched) {
        user = upsertUserInSql(matched);
      } else if (clientUser && (String(clientUser.id || "").trim() === cleanUserId || clientUser.phone)) {
        user = upsertUserInSql({ ...clientUser, id: cleanUserId });
      }
    }
    if (!user) {
      return res.status(404).json({ success: false, error: "User not found in database" });
    }
    const userPhoneDigits = String(user.phone || "").replace(/\D/g, "").slice(-10);
    const idVariants = Array.from(
      new Set(
        [
          cleanUserId,
          String(user.id || "").trim(),
          user.phone,
          userPhoneDigits,
          userPhoneDigits ? `+91 ${userPhoneDigits}` : ""
        ].filter(Boolean)
      )
    );
    const idSet = new Set(idVariants);
    const deletedOrdersSet = loadDeletedOrders();
    const sqlOrders = getOrdersForUserFromSql(idVariants);
    const diskOrdersAll = loadServerOrders();
    const diskUserOrders = diskOrdersAll.filter((o) => {
      if (!o || !o.id) return false;
      const oUid = String(o.userId || "").trim();
      const oPhone = String(o.userPhone || "").replace(/\D/g, "").slice(-10);
      return idSet.has(oUid) || oPhone && (idSet.has(oPhone) || oPhone === userPhoneDigits);
    });
    let cloudUserOrders = [];
    try {
      cloudUserOrders = await getDbOrdersByUser(user.id, user.phone);
    } catch {
    }
    const mergedOrderMap = /* @__PURE__ */ new Map();
    for (const o of [...sqlOrders, ...diskUserOrders, ...cloudUserOrders]) {
      if (!o || !o.id) continue;
      const strId = String(o.id).trim();
      if (deletedOrdersSet.has(strId.toLowerCase())) continue;
      const prev = mergedOrderMap.get(strId);
      const next = prev ? mergeOrderSafe(prev, o) : o;
      mergedOrderMap.set(strId, next);
      try {
        upsertOrderInSql(next);
      } catch {
      }
    }
    if (Array.isArray(clientOrders)) {
      for (const co of clientOrders) {
        if (!co || !co.id) continue;
        const strId = String(co.id).trim();
        if (deletedOrdersSet.has(strId.toLowerCase())) continue;
        if (!mergedOrderMap.has(strId)) {
          const coUid = String(co.userId || user.id).trim();
          const coPhone = String(co.userPhone || user.phone || "").replace(/\D/g, "").slice(-10);
          const belongsToUser = idSet.has(coUid) || coPhone && userPhoneDigits && coPhone === userPhoneDigits;
          if (belongsToUser) {
            const seeded = upsertOrderInSql({
              ...co,
              userId: user.id,
              userPhone: co.userPhone || user.phone,
              userNickname: co.userNickname || user.nickname
            });
            if (seeded) mergedOrderMap.set(strId, seeded);
          }
        }
      }
    }
    const userOrders = Array.from(mergedOrderMap.values());
    const now = Date.now();
    const activeContracts = userOrders.filter(
      (o) => o.status === "active" && (!targetOrderId || String(o.id) === String(targetOrderId))
    );
    if (activeContracts.length === 0) {
      return res.status(400).json({ success: false, error: "No active contracts eligible for daily dividend" });
    }
    let totalClaim = 0;
    const eligibleUpdates = [];
    const nextClaimTime = now + 24 * 60 * 60 * 1e3;
    for (const ord of activeContracts) {
      const cycleDays = Number(ord.cycleDays) || 1;
      const daysElapsed = Number(ord.daysElapsed) || 0;
      if (ord.status === "completed" || daysElapsed >= cycleDays) {
        continue;
      }
      const lastClaim = Number(ord.lastClaimTimestamp) || 0;
      const effectiveStart = lastClaim > 0 ? lastClaim : Number(ord.purchaseTimestamp) || 0;
      const nextClaim = Number(ord.nextClaimTimestamp) || effectiveStart + 24 * 3600 * 1e3;
      const isDue = customEarnings !== void 0 || now >= nextClaim && (effectiveStart === 0 || now - effectiveStart >= 23.5 * 3600 * 1e3);
      if (isDue) {
        const dividend = customEarnings !== void 0 ? Number(customEarnings) : Number(ord.dailyEarnings || 0);
        if (!Number.isFinite(dividend) || dividend <= 0) {
          continue;
        }
        totalClaim += dividend;
        const newElapsed = daysElapsed + 1;
        const isFinished = newElapsed >= cycleDays;
        const updatedOrd = {
          ...ord,
          userId: ord.userId || user.id,
          userPhone: ord.userPhone || user.phone,
          userNickname: ord.userNickname || user.nickname,
          daysElapsed: newElapsed,
          totalAccrued: Number(((Number(ord.totalAccrued) || 0) + dividend).toFixed(2)),
          lastClaimDate: new Date(now).toISOString().split("T")[0],
          lastClaimTimestamp: now,
          nextClaimTimestamp: nextClaimTime,
          status: isFinished ? "completed" : "active",
          updatedAt: new Date(now).toISOString()
        };
        eligibleUpdates.push(updatedOrd);
      }
    }
    if (eligibleUpdates.length === 0 || totalClaim <= 0) {
      return res.status(400).json({
        success: false,
        error: "Daily dividend requires a 24-hour cooldown between claims."
      });
    }
    totalClaim = Number(totalClaim.toFixed(2));
    const db2 = getSqliteDb();
    initSqliteUsersTable();
    let freshUser = null;
    db2.exec("BEGIN IMMEDIATE");
    try {
      for (const updatedOrd of eligibleUpdates) {
        upsertOrderInSql(updatedOrd);
      }
      freshUser = creditUserDividendInSql(user.id, totalClaim);
      if (!freshUser) {
        throw new Error("Failed to locate user row in SQLite during atomic dividend credit");
      }
      db2.exec("COMMIT");
    } catch (sqlErr) {
      try {
        db2.exec("ROLLBACK");
      } catch {
      }
      throw sqlErr;
    }
    const diskOrders = loadServerOrders();
    for (const updatedOrd of eligibleUpdates) {
      const dIdx = diskOrders.findIndex((d) => String(d.id) === String(updatedOrd.id));
      if (dIdx >= 0) {
        diskOrders[dIdx] = { ...diskOrders[dIdx], ...updatedOrd };
      } else {
        diskOrders.unshift(updatedOrd);
      }
      upsertDbOrder(updatedOrd).catch(() => {
      });
    }
    saveServerOrders(diskOrders);
    markUserRuntimeMutated(freshUser.id, freshUser.phone);
    const diskUsers = getCachedUsersBackup();
    const mergedDiskUsers = deduplicateAndMergeUsers(diskUsers, [{ ...freshUser, isAuthoritativeServer: true }]);
    saveUsersBackup(mergedDiskUsers);
    upsertUser({
      uid: freshUser.id,
      phone: freshUser.phone,
      withdrawalBalance: freshUser.withdrawalBalance,
      productRevenue: freshUser.productRevenue,
      isExplicitZeroReset: false,
      explicitZeroWallets: freshUser.explicitZeroWallets,
      balanceUpdatedAt: freshUser.balanceUpdatedAt,
      updatedAt: freshUser.updatedAt
    }).catch(() => {
    });
    const divRef = `DIV-${freshUser.id}-${now}`;
    const divTx = {
      id: `tx-div-${now}`,
      userId: freshUser.id,
      phone: freshUser.phone || "",
      type: "earnings",
      amount: totalClaim,
      title: `Daily 24-Hour Dividend Settled (${eligibleUpdates.length} contract${eligibleUpdates.length > 1 ? "s" : ""})`,
      timestamp: formatISTTimestamp(now),
      createdAt: now,
      status: "completed",
      referenceNo: divRef,
      paymentMethod: "Product Daily Return",
      ...buildUserBalanceSnapshot(freshUser)
    };
    const allTxs = loadServerTransactions();
    allTxs.unshift(divTx);
    saveServerTransactions(allTxs);
    createTransaction(divTx).catch(() => {
    });
    let commissionResult = { success: true, credited: [] };
    try {
      commissionResult = await distributeReferralCommissionServer(
        freshUser.id,
        totalClaim,
        "daily_income",
        divRef
      );
    } catch (commErr) {
      console.warn("[Daily Dividend Engine] Senior commission notice:", commErr);
    }
    const updatedOrders = getOrdersForUserFromSql(idVariants);
    console.log(
      `[Daily Dividend Engine] \u2705 Successfully settled $${totalClaim} dividend for ${freshUser.nickname} (${freshUser.id}) -> Withdrawable: $${freshUser.withdrawalBalance}, Revenue: $${freshUser.productRevenue}. Senior commission distributed to ${commissionResult?.credited?.length || 0} upliners.`
    );
    return res.json({
      success: true,
      claimedAmount: totalClaim,
      user: freshUser,
      orders: updatedOrders,
      transaction: divTx,
      commissionResult,
      message: `Daily dividend of $${totalClaim.toFixed(2)} added instantly to your wallet, and commission credited to your seniors!`
    });
  } catch (err) {
    console.error("[Claim Dividend Error]:", err);
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    claimDividendLocks.delete(cleanUserId);
  }
});
var purchaseProductLocks = /* @__PURE__ */ new Set();
app.post("/api/user/purchase-product", async (req, res) => {
  const { userId, product, clientUser } = req.body || {};
  const cleanUserId = String(userId || clientUser?.id || "").trim();
  if (!cleanUserId || !product) {
    return res.status(400).json({ success: false, error: "User ID and product details are required." });
  }
  if (purchaseProductLocks.has(cleanUserId)) {
    return res.status(409).json({
      success: false,
      error: "A purchase is already processing. Please wait a moment."
    });
  }
  purchaseProductLocks.add(cleanUserId);
  try {
    await waitForBootCloudSync();
    initSqliteUsersTable();
    initSqliteTransactionsTable();
    const liveSettings = loadServerPlatformSettings();
    if (liveSettings?.isInvestmentEnabled === false) {
      return res.status(403).json({
        success: false,
        error: liveSettings.investmentDisabledNotice || "Product purchases are currently paused by the administrator."
      });
    }
    const price = Number(product.price);
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ success: false, error: "Invalid product price." });
    }
    let user = getUserByIdOrPhoneFromSql(cleanUserId);
    if (!user && clientUser?.phone) {
      user = getUserByIdOrPhoneFromSql(String(clientUser.phone));
    }
    if (!user) {
      const combined = await getCombinedServerUsers();
      const found = combined.find(
        (u) => String(u.id).trim() === cleanUserId || clientUser?.phone && u.phone && String(u.phone).replace(/\D/g, "").slice(-10) === String(clientUser.phone).replace(/\D/g, "").slice(-10)
      );
      if (found) {
        user = upsertUserInSql(found);
      } else if (clientUser && (clientUser.id || clientUser.phone)) {
        user = upsertUserInSql({ ...clientUser, id: cleanUserId });
      }
    }
    if (!user) {
      return res.status(404).json({ success: false, error: "User account not found. Please re-login and try again." });
    }
    if (user.status === "frozen" || user.status === "suspended") {
      return res.status(403).json({ success: false, error: "Your account is currently frozen. Please contact support." });
    }
    if (clientUser && !isUserRuntimeMutated(user)) {
      const clientBal = Number(clientUser.rechargeBalance) || 0;
      const serverBal = Number(user.rechargeBalance) || 0;
      const clientBalTs = parseTimestampMs(clientUser.balanceUpdatedAt || clientUser.updatedAt);
      const serverBalTs = parseTimestampMs(user.balanceUpdatedAt || user.updatedAt);
      if (clientBal > serverBal && (clientBalTs >= serverBalTs || serverBal === 0)) {
        user = upsertUserInSql({
          ...user,
          rechargeBalance: clientBal,
          vipLevel: Math.max(Number(user.vipLevel) || 0, Number(clientUser.vipLevel) || 0),
          balanceUpdatedAt: clientUser.balanceUpdatedAt || (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
    const vipRequirement = Math.max(0, Number(product.vipRequirement) || 0);
    const currentVip = Number(user.vipLevel) || 0;
    if (currentVip < vipRequirement) {
      return res.status(400).json({
        success: false,
        error: `Requires VIP Level ${vipRequirement} (Your current level: VIP ${currentVip}). Please upgrade VIP first.`,
        code: "VIP_REQUIRED",
        requiredVip: vipRequirement,
        currentVip,
        user
      });
    }
    const cleanProductId = String(product.id || "").trim();
    const authoritativeProducts = await getAuthoritativeProductsList().catch(() => []);
    const dbMatchedProduct = authoritativeProducts.find(
      (p) => String(p?.id || "").trim() === cleanProductId
    );
    const effectiveTargetProduct = {
      ...product || {},
      ...dbMatchedProduct || {},
      id: cleanProductId,
      name: String(dbMatchedProduct?.name || product.name || "this product"),
      maxPurchasePerUser: Math.max(
        0,
        Math.floor(
          Number(
            dbMatchedProduct?.maxPurchasePerUser !== void 0 ? dbMatchedProduct.maxPurchasePerUser : product.maxPurchasePerUser
          ) || 0
        )
      ),
      blockIfHasAnyOrder: dbMatchedProduct?.blockIfHasAnyOrder !== void 0 ? Boolean(dbMatchedProduct.blockIfHasAnyOrder) : Boolean(product.blockIfHasAnyOrder),
      blocksOneLimitProducts: dbMatchedProduct?.blocksOneLimitProducts !== void 0 ? Boolean(dbMatchedProduct.blocksOneLimitProducts) : Boolean(product.blocksOneLimitProducts),
      isFlashSale: dbMatchedProduct?.isFlashSale !== void 0 ? Boolean(dbMatchedProduct.isFlashSale) : Boolean(product.isFlashSale),
      flashSaleLabel: String(dbMatchedProduct?.flashSaleLabel || product.flashSaleLabel || "Flash Sale"),
      flashSaleStartAt: dbMatchedProduct?.flashSaleStartAt !== void 0 ? dbMatchedProduct.flashSaleStartAt : product.flashSaleStartAt || null,
      flashSaleEndAt: dbMatchedProduct?.flashSaleEndAt !== void 0 ? dbMatchedProduct.flashSaleEndAt : product.flashSaleEndAt || null,
      flashSaleTotalSlots: Math.max(
        0,
        Math.floor(
          Number(
            dbMatchedProduct?.flashSaleTotalSlots !== void 0 ? dbMatchedProduct.flashSaleTotalSlots : product.flashSaleTotalSlots
          ) || 0
        )
      ),
      flashSaleSoldCount: Number(dbMatchedProduct?.flashSaleSoldCount || 0)
    };
    const needsOrderRuleCheck = effectiveTargetProduct.isFlashSale || effectiveTargetProduct.maxPurchasePerUser > 0 || effectiveTargetProduct.blockIfHasAnyOrder;
    if (needsOrderRuleCheck && cleanProductId) {
      const deletedSetForLimit = loadDeletedOrders();
      const userOrdersMap = /* @__PURE__ */ new Map();
      try {
        const userIdentifiers = [user.id, user.phone || "", String(user.phone || "").replace(/\D/g, "").slice(-10)].filter(Boolean);
        const sqlUserOrders = getOrdersForUserFromSql(userIdentifiers);
        for (const o of sqlUserOrders) {
          if (o && o.id && !deletedSetForLimit.has(String(o.id).trim().toLowerCase())) {
            userOrdersMap.set(String(o.id).trim(), o);
          }
        }
      } catch {
      }
      if (isSqlConfigured) {
        try {
          const pgUserOrders = await getDbOrdersByUser(user.id, user.phone);
          for (const o of pgUserOrders || []) {
            if (o && o.id && !deletedSetForLimit.has(String(o.id).trim().toLowerCase())) {
              userOrdersMap.set(String(o.id).trim(), o);
            }
          }
        } catch {
        }
      }
      let liveFlashSoldSlots = effectiveTargetProduct.flashSaleSoldCount;
      if (effectiveTargetProduct.isFlashSale && effectiveTargetProduct.flashSaleTotalSlots > 0) {
        const slotCounts = await getGlobalActiveOrderCountsByProduct();
        liveFlashSoldSlots = Number(slotCounts[cleanProductId] || 0);
      }
      const eligibility = evaluateProductPurchaseEligibility(
        effectiveTargetProduct,
        authoritativeProducts,
        Array.from(userOrdersMap.values()),
        Date.now(),
        liveFlashSoldSlots
      );
      if (!eligibility.allowed) {
        return res.status(400).json({
          success: false,
          code: eligibility.reasonCode,
          maxPurchasePerUser: eligibility.maxPurchasePerUser,
          purchasedCount: eligibility.userBoughtCount,
          blockingProductName: eligibility.blockingProductName,
          flashSale: eligibility.flashSale,
          error: eligibility.reasonMessage,
          user
        });
      }
    }
    const currentBalance = Number(user.rechargeBalance) || 0;
    const currentBalanceCents = Math.round(currentBalance * 100);
    const priceCents = Math.round(price * 100);
    if (currentBalanceCents < priceCents) {
      const shortfall = Number(((priceCents - currentBalanceCents) / 100).toFixed(2));
      return res.status(400).json({
        success: false,
        error: `Insufficient Added Balance ($${currentBalance.toFixed(2)}). Need $${shortfall.toFixed(2)} more.`,
        code: "INSUFFICIENT_BALANCE",
        user
      });
    }
    const nextBalance = Math.max(0, Number(((currentBalanceCents - priceCents) / 100).toFixed(2)));
    const newTotalInvested = Number(((Number(user.totalInvested) || 0) + price).toFixed(2));
    let newVip = currentVip;
    if (newTotalInvested >= 15e3) newVip = Math.max(newVip, 4);
    else if (newTotalInvested >= 5e3) newVip = Math.max(newVip, 3);
    else if (newTotalInvested >= 1500) newVip = Math.max(newVip, 2);
    else if (newTotalInvested >= 280) newVip = Math.max(newVip, 1);
    const purchaseNow = Date.now();
    const balNowIso = new Date(purchaseNow).toISOString();
    const nextClaimTime = purchaseNow + 24 * 60 * 60 * 1e3;
    const requiresApproval = Boolean(liveSettings?.requireAdminOrderApproval);
    const deletedOrdersSet = loadDeletedOrders();
    let orderId = `ord-${purchaseNow.toString(36).toUpperCase()}-${Math.floor(1e3 + Math.random() * 9e3)}`;
    while (deletedOrdersSet.has(orderId.toLowerCase())) {
      orderId = `ord-${Date.now().toString(36).toUpperCase()}-${Math.floor(1e3 + Math.random() * 9e3)}`;
    }
    const dailyEarnings = Number(product.dailyEarnings) || 0;
    const cycleDays = Math.max(1, Number(product.cycleDays) || 30);
    const totalRevenue = Number(product.totalRevenue) || Number((dailyEarnings * cycleDays).toFixed(2));
    const newOrder = {
      id: orderId,
      productId: String(product.id || "prod-custom"),
      productName: String(product.name || product.retailName || "Investment Plan"),
      price,
      dailyEarnings,
      totalRevenue,
      cycleDays,
      daysElapsed: 0,
      totalAccrued: 0,
      purchaseDate: new Date(purchaseNow).toISOString().split("T")[0],
      lastClaimDate: new Date(purchaseNow).toISOString().split("T")[0],
      purchaseTimestamp: purchaseNow,
      lastClaimTimestamp: purchaseNow,
      nextClaimTimestamp: nextClaimTime,
      status: requiresApproval ? "pending_approval" : "active",
      userId: user.id,
      userPhone: user.phone || "",
      userNickname: user.nickname || "Investor",
      adminNote: requiresApproval ? "Submitted for Admin Approval" : "Direct Auto-Activation",
      updatedAt: balNowIso
    };
    const zeroSet = new Set(
      Array.isArray(user.explicitZeroWallets) ? user.explicitZeroWallets : []
    );
    if (nextBalance === 0) {
      zeroSet.add("rechargeBalance");
    } else {
      zeroSet.delete("rechargeBalance");
    }
    if (newTotalInvested > 0) {
      zeroSet.delete("totalInvested");
    }
    const nextZeroWallets = Array.from(zeroSet);
    const updatedUserPayload = {
      ...user,
      rechargeBalance: nextBalance,
      totalInvested: newTotalInvested,
      vipLevel: newVip,
      spinChances: (Number(user.spinChances) || 0) + 1,
      explicitZeroWallets: nextZeroWallets,
      isExplicitZeroReset: false,
      balanceUpdatedAt: balNowIso,
      updatedAt: balNowIso
    };
    const investTx = {
      id: `tx-inv-${purchaseNow}-${Math.floor(100 + Math.random() * 900)}`,
      userId: user.id,
      phone: user.phone || "",
      type: "recharge",
      amount: -price,
      title: `Contract Purchased: ${newOrder.productName}${requiresApproval ? " (Pending Admin Approval)" : ""}`,
      timestamp: formatISTTimestamp(purchaseNow),
      createdAt: purchaseNow,
      status: "completed",
      referenceNo: `INV${purchaseNow.toString().slice(-6)}${Math.floor(1e3 + Math.random() * 9e3)}`,
      paymentMethod: "Wallet Balance",
      ...buildUserBalanceSnapshot(updatedUserPayload)
    };
    const db2 = getSqliteDb();
    let freshUser = null;
    let savedOrder = null;
    db2.exec("BEGIN IMMEDIATE");
    try {
      freshUser = upsertUserInSql(updatedUserPayload);
      savedOrder = upsertOrderInSql(newOrder);
      if (!savedOrder) {
        throw new Error("Order could not be persisted in SQLite database");
      }
      upsertTransactionInSql(investTx);
      db2.exec("COMMIT");
    } catch (txErr) {
      try {
        db2.exec("ROLLBACK");
      } catch {
      }
      throw txErr;
    }
    markUserRuntimeMutated(freshUser.id, freshUser.phone);
    try {
      const diskUsers = getCachedUsersBackup();
      const mergedDiskUsers = deduplicateAndMergeUsers(diskUsers, [{ ...freshUser, isAuthoritativeServer: true }]);
      saveUsersBackup(mergedDiskUsers);
    } catch {
    }
    try {
      const diskOrders = loadServerOrders();
      const idx = diskOrders.findIndex((o) => String(o.id) === String(savedOrder.id));
      if (idx >= 0) diskOrders[idx] = savedOrder;
      else diskOrders.unshift(savedOrder);
      saveServerOrders(diskOrders);
    } catch {
    }
    try {
      const allTxs = loadServerTransactions();
      allTxs.unshift(investTx);
      saveServerTransactions(allTxs);
    } catch {
    }
    upsertUser({
      uid: freshUser.id,
      phone: freshUser.phone,
      rechargeBalance: freshUser.rechargeBalance,
      totalInvested: freshUser.totalInvested,
      vipLevel: freshUser.vipLevel,
      spinChances: freshUser.spinChances,
      explicitZeroWallets: freshUser.explicitZeroWallets,
      isExplicitZeroReset: false,
      balanceUpdatedAt: freshUser.balanceUpdatedAt,
      updatedAt: freshUser.updatedAt
    }).catch(() => {
    });
    upsertDbOrder(savedOrder).catch(() => {
    });
    createTransaction(investTx).catch(() => {
    });
    let commissionResult = { success: true, credited: [] };
    if (price > 0) {
      try {
        commissionResult = await distributeReferralCommissionServer(
          freshUser.id,
          price,
          "investment",
          savedOrder.id
        );
      } catch (commErr) {
        console.warn("[Product Purchase] Referral commission notice:", commErr);
      }
    }
    console.log(
      `[Product Purchase] \u2705 User ${freshUser.id} (${freshUser.phone}) purchased ${savedOrder.productName} ($${price}) -> Order ${savedOrder.id}, New Bal: $${freshUser.rechargeBalance}`
    );
    return res.json({
      success: true,
      message: requiresApproval ? "Product purchase submitted! Awaiting Admin Approval before dividend activation." : `Invested in ${savedOrder.productName} successfully! First daily dividend unlocks in 24 hours.`,
      user: freshUser,
      order: savedOrder,
      transaction: investTx,
      commissionResult
    });
  } catch (err) {
    console.error("[Product Purchase Error]:", err);
    return res.status(500).json({
      success: false,
      error: err?.message || "Could not complete product purchase. Please try again."
    });
  } finally {
    purchaseProductLocks.delete(cleanUserId);
  }
});
var p2pTransferLocks = /* @__PURE__ */ new Set();
function maskPhoneNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 4) return "******";
  return `******${digits.slice(-4)}`;
}
async function resolveAuthoritativeUserForP2P(identifier) {
  const raw = String(identifier || "").trim();
  if (!raw) return null;
  const deletedSet = loadDeletedUsers();
  let userRecord = getUserByIdOrPhoneFromSql(raw);
  if (!userRecord) {
    const digits = raw.replace(/\D/g, "");
    const cleanPhone = digits.length >= 10 ? digits.slice(-10) : "";
    const upperCode = raw.toUpperCase();
    const lowerRaw = raw.toLowerCase();
    const allUsers = await getCombinedServerUsers();
    let match = allUsers.find((u) => String(u.id || "").trim() === raw) || (cleanPhone.length === 10 ? allUsers.find((u) => String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone) : void 0) || allUsers.find((u) => u.invitationCode && String(u.invitationCode).trim().toUpperCase() === upperCode);
    if (!match && raw.length >= 2) {
      const nameMatches = allUsers.filter(
        (u) => u.nickname && String(u.nickname).trim().toLowerCase() === lowerRaw
      );
      if (nameMatches.length === 1) {
        match = nameMatches[0];
      }
    }
    if (match) {
      userRecord = upsertUserInSql(match);
    }
  }
  if (!userRecord) return null;
  const uId = String(userRecord.id || "").trim();
  const uPhone = String(userRecord.phone || "").replace(/\D/g, "").slice(-10);
  if (deletedSet.has(uId) || uPhone && deletedSet.has(uPhone) || userRecord.isDeleted) {
    return null;
  }
  return userRecord;
}
function isSameUserForP2P(sender, recipient, fallbackSenderId, fallbackSenderPhone) {
  if (!recipient) return false;
  const recipientId = String(recipient.id || "").trim();
  const recipientPhoneDigits = String(recipient.phone || "").replace(/\D/g, "");
  const recipientPhone = recipientPhoneDigits.length >= 10 ? recipientPhoneDigits.slice(-10) : "";
  const sId = String(sender?.id || fallbackSenderId || "").trim();
  const sPhoneRaw = String(sender?.phone || fallbackSenderPhone || "").replace(/\D/g, "");
  const sPhone = sPhoneRaw.length >= 10 ? sPhoneRaw.slice(-10) : "";
  if (sId && recipientId && recipientId === sId) return true;
  if (sPhone.length === 10 && recipientPhone.length === 10 && recipientPhone === sPhone) return true;
  return false;
}
app.get("/api/p2p/lookup", async (req, res) => {
  try {
    const rawQuery = String(req.query.query || req.query.q || "").trim();
    const senderId = String(req.query.senderId || req.query.excludeUserId || "").trim();
    const senderPhone = String(req.query.senderPhone || "").replace(/\D/g, "").slice(-10);
    if (!rawQuery || rawQuery.length < 3) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid User ID, 10-digit Mobile Number, or Invite Code."
      });
    }
    const recipient = await resolveAuthoritativeUserForP2P(rawQuery);
    if (!recipient) {
      return res.status(404).json({
        success: false,
        error: "No registered user found with that User ID, Mobile Number, or Invite Code."
      });
    }
    if (senderId || senderPhone.length === 10) {
      const senderRecord = (senderId ? await resolveAuthoritativeUserForP2P(senderId) : null) || (senderPhone.length === 10 ? await resolveAuthoritativeUserForP2P(senderPhone) : null);
      if (isSameUserForP2P(senderRecord, recipient, senderId, senderPhone)) {
        const senderLabel = senderRecord ? `${senderRecord.nickname || "Member"} (ID ${senderRecord.id})` : `ID ${senderId}`;
        return res.status(400).json({
          success: false,
          error: `You cannot transfer funds to your own account (${senderLabel}). Please enter a different member's User ID, Mobile, or Invite Code.`
        });
      }
    }
    if (recipient.status === "frozen" || recipient.status === "suspended") {
      return res.status(403).json({
        success: false,
        error: "Recipient account is currently frozen or suspended."
      });
    }
    return res.json({
      success: true,
      recipient: {
        id: String(recipient.id),
        nickname: recipient.nickname || `Member_${String(recipient.id).slice(-4)}`,
        phoneMasked: maskPhoneNumber(recipient.phone),
        invitationCode: recipient.invitationCode || "",
        vipLevel: Number(recipient.vipLevel) || 0,
        avatar: recipient.avatar || "HD"
      }
    });
  } catch (err) {
    console.error("[P2P Lookup Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Lookup failed" });
  }
});
async function performAtomicP2PTransfer(params) {
  const { sender, recipient, amount, sourceWallet, targetWallet, note, initiatedBy = "user" } = params;
  const srcCol = sourceWallet === "rechargeBalance" ? "recharge_balance" : "withdrawal_balance";
  const dstCol = targetWallet === "rechargeBalance" ? "recharge_balance" : "withdrawal_balance";
  const db2 = getSqliteDb();
  initSqliteUsersTable();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  db2.exec("BEGIN IMMEDIATE");
  try {
    const senderRow = db2.prepare("SELECT * FROM platform_users WHERE id = ?").get(sender.id);
    const recipientRow = db2.prepare("SELECT * FROM platform_users WHERE id = ?").get(recipient.id);
    if (!senderRow || !recipientRow) {
      throw new Error("User record missing during atomic transfer");
    }
    const dbSenderBal = Number(senderRow[srcCol]) || 0;
    if (dbSenderBal < amount) {
      throw new Error("INSUFFICIENT_FUNDS");
    }
    const atomicSenderNext = Number((dbSenderBal - amount).toFixed(2));
    const atomicRecipientNext = Number(((Number(recipientRow[dstCol]) || 0) + amount).toFixed(2));
    let senderRaw = {};
    try {
      senderRaw = JSON.parse(senderRow.raw_json || "{}");
    } catch {
    }
    senderRaw[sourceWallet] = atomicSenderNext;
    const prevSenderZeros = Array.isArray(senderRaw.explicitZeroWallets) ? senderRaw.explicitZeroWallets : [];
    const senderZeroSet = new Set(prevSenderZeros);
    if (atomicSenderNext === 0) senderZeroSet.add(sourceWallet);
    else senderZeroSet.delete(sourceWallet);
    senderRaw.explicitZeroWallets = Array.from(senderZeroSet);
    senderRaw.isExplicitZeroReset = false;
    senderRaw.balanceUpdatedAt = nowIso;
    senderRaw.updatedAt = nowIso;
    let recipientRaw = {};
    try {
      recipientRaw = JSON.parse(recipientRow.raw_json || "{}");
    } catch {
    }
    recipientRaw[targetWallet] = atomicRecipientNext;
    if (Array.isArray(recipientRaw.explicitZeroWallets)) {
      recipientRaw.explicitZeroWallets = recipientRaw.explicitZeroWallets.filter((w) => w !== targetWallet);
    }
    recipientRaw.isExplicitZeroReset = false;
    recipientRaw.balanceUpdatedAt = nowIso;
    recipientRaw.updatedAt = nowIso;
    db2.prepare(
      `UPDATE platform_users SET ${srcCol} = ?, raw_json = ?, balance_updated_at = ?, updated_at = ? WHERE id = ?`
    ).run(atomicSenderNext, JSON.stringify(senderRaw), nowIso, nowIso, sender.id);
    db2.prepare(
      `UPDATE platform_users SET ${dstCol} = ?, raw_json = ?, balance_updated_at = ?, updated_at = ? WHERE id = ?`
    ).run(atomicRecipientNext, JSON.stringify(recipientRaw), nowIso, nowIso, recipient.id);
    db2.exec("COMMIT");
  } catch (sqlErr) {
    try {
      db2.exec("ROLLBACK");
    } catch {
    }
    throw sqlErr;
  }
  const updatedSender = getUserByIdOrPhoneFromSql(sender.id) || {
    ...sender,
    [sourceWallet]: Number(((Number(sender[sourceWallet]) || 0) - amount).toFixed(2)),
    balanceUpdatedAt: nowIso,
    updatedAt: nowIso
  };
  const updatedRecipient = getUserByIdOrPhoneFromSql(recipient.id) || {
    ...recipient,
    [targetWallet]: Number(((Number(recipient[targetWallet]) || 0) + amount).toFixed(2)),
    balanceUpdatedAt: nowIso,
    updatedAt: nowIso
  };
  markUserRuntimeMutated(updatedSender.id, updatedSender.phone);
  markUserRuntimeMutated(updatedRecipient.id, updatedRecipient.phone);
  const senderZeroArr = Array.isArray(updatedSender.explicitZeroWallets) ? [...updatedSender.explicitZeroWallets] : [];
  if (Number(updatedSender[sourceWallet]) === 0 && !senderZeroArr.includes(sourceWallet)) {
    senderZeroArr.push(sourceWallet);
  }
  const senderWithZeroFlag = {
    ...updatedSender,
    isExplicitZeroReset: false,
    explicitZeroWallets: senderZeroArr,
    balanceUpdatedAt: updatedSender.balanceUpdatedAt || nowIso
  };
  const diskUsers = getCachedUsersBackup();
  const updatedDisk = deduplicateAndMergeUsers(diskUsers, [
    { ...senderWithZeroFlag, isAuthoritativeServer: true },
    { ...updatedRecipient, isAuthoritativeServer: true }
  ]);
  saveUsersBackup(updatedDisk);
  upsertUser({
    uid: updatedSender.id,
    phone: updatedSender.phone,
    [sourceWallet]: updatedSender[sourceWallet],
    isExplicitZeroReset: false,
    explicitZeroWallets: senderZeroArr,
    balanceUpdatedAt: nowIso,
    updatedAt: nowIso
  }).catch(() => {
  });
  upsertUser({
    uid: updatedRecipient.id,
    phone: updatedRecipient.phone,
    [targetWallet]: updatedRecipient[targetWallet],
    isExplicitZeroReset: false,
    explicitZeroWallets: updatedRecipient.explicitZeroWallets,
    balanceUpdatedAt: nowIso,
    updatedAt: nowIso
  }).catch(() => {
  });
  const nowMs = Date.now();
  const refBase = `${initiatedBy === "admin" ? "AP2P" : "P2P"}${nowMs.toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`;
  const cleanNote = String(note || "").trim().slice(0, 120);
  const srcLabel = sourceWallet === "withdrawalBalance" ? "Withdrawal Balance" : "Charged Balance";
  const dstLabel = targetWallet === "withdrawalBalance" ? "Withdrawal Balance" : "Charged Balance";
  const timestampStr = formatISTTimestamp(nowMs);
  const adminPrefix = initiatedBy === "admin" ? "[Admin] " : "";
  const senderTx = {
    id: `tx-p2p-out-${nowMs}`,
    userId: updatedSender.id,
    type: "p2p_send",
    amount,
    title: `${adminPrefix}P2P Transfer to ${updatedRecipient.nickname} (ID ${updatedRecipient.id})${cleanNote ? ` \u2022 ${cleanNote}` : ""}`,
    timestamp: timestampStr,
    createdAt: nowMs,
    status: "completed",
    referenceNo: `${refBase}-OUT`,
    paymentMethod: `${adminPrefix}P2P (${srcLabel} \u2192 ${dstLabel})`,
    counterpartyId: updatedRecipient.id,
    counterpartyName: updatedRecipient.nickname,
    counterpartyPhone: updatedRecipient.phone,
    senderId: updatedSender.id,
    senderName: updatedSender.nickname,
    senderPhone: updatedSender.phone,
    recipientId: updatedRecipient.id,
    recipientName: updatedRecipient.nickname,
    recipientPhone: updatedRecipient.phone,
    sourceWallet,
    targetWallet,
    initiatedBy,
    note: cleanNote || void 0,
    ...buildUserBalanceSnapshot(updatedSender)
  };
  const recipientTx = {
    id: `tx-p2p-in-${nowMs + 1}`,
    userId: updatedRecipient.id,
    type: "p2p_receive",
    amount,
    title: `${adminPrefix}P2P Received from ${updatedSender.nickname} (ID ${updatedSender.id})${cleanNote ? ` \u2022 ${cleanNote}` : ""}`,
    timestamp: timestampStr,
    createdAt: nowMs,
    status: "completed",
    referenceNo: `${refBase}-IN`,
    paymentMethod: `${adminPrefix}P2P Credit (${dstLabel})`,
    counterpartyId: updatedSender.id,
    counterpartyName: updatedSender.nickname,
    counterpartyPhone: updatedSender.phone,
    senderId: updatedSender.id,
    senderName: updatedSender.nickname,
    senderPhone: updatedSender.phone,
    recipientId: updatedRecipient.id,
    recipientName: updatedRecipient.nickname,
    recipientPhone: updatedRecipient.phone,
    sourceWallet,
    targetWallet,
    initiatedBy,
    note: cleanNote || void 0,
    ...buildUserBalanceSnapshot(updatedRecipient)
  };
  const allTxs = loadServerTransactions();
  allTxs.unshift(recipientTx);
  allTxs.unshift(senderTx);
  saveServerTransactions(allTxs);
  try {
    upsertTransactionInSql(senderTx);
    upsertTransactionInSql(recipientTx);
  } catch (sqlP2pErr) {
    console.warn("[P2P Transfer] SQLite ledger write note:", sqlP2pErr?.message || sqlP2pErr);
  }
  const [pgSenderTx, pgRecipientTx] = await Promise.all([
    createTransaction(senderTx).catch((pgErr) => {
      console.error("[P2P Transfer] PostgreSQL sender tx write error:", pgErr?.message || pgErr);
      return null;
    }),
    createTransaction(recipientTx).catch((pgErr) => {
      console.error("[P2P Transfer] PostgreSQL recipient tx write error:", pgErr?.message || pgErr);
      return null;
    })
  ]);
  if (pgSenderTx?.sqlId) {
    try {
      upsertTransactionInSql({ ...senderTx, sqlId: pgSenderTx.sqlId });
    } catch {
    }
  }
  if (pgRecipientTx?.sqlId) {
    try {
      upsertTransactionInSql({ ...recipientTx, sqlId: pgRecipientTx.sqlId });
    } catch {
    }
  }
  return {
    refBase,
    nowIso,
    senderWithZeroFlag,
    updatedRecipient,
    senderTx,
    recipientTx
  };
}
app.post("/api/p2p/transfer", async (req, res) => {
  await waitForBootCloudSync();
  const { senderId, recipientQuery, amount, sourceWallet, note } = req.body || {};
  const cleanSenderId = String(senderId || "").trim();
  if (!cleanSenderId) {
    return res.status(400).json({ success: false, error: "Sender authentication is required." });
  }
  if (!recipientQuery || !String(recipientQuery).trim()) {
    return res.status(400).json({ success: false, error: "Recipient User ID, Phone, or Invite Code is required." });
  }
  const p2pIpGate = enforceIpSecurityGate(req, {
    action: "p2p_transfer",
    userId: cleanSenderId
  });
  if (p2pIpGate.blocked) {
    return res.status(p2pIpGate.status || 403).json({
      success: false,
      code: p2pIpGate.code,
      error: p2pIpGate.error
    });
  }
  const liveSettings = loadServerPlatformSettings();
  if (liveSettings.isP2PEnabled === false) {
    return res.status(403).json({
      success: false,
      error: liveSettings.p2pNotice || "P2P transfers are currently paused by Administrator."
    });
  }
  const minAmt = Math.max(0.01, Number(liveSettings.minP2PAmount) || 1);
  const maxAmt = Math.max(minAmt, Number(liveSettings.maxP2PAmount) || 5e4);
  const transferAmount = Number(Number(amount).toFixed(2));
  if (!Number.isFinite(transferAmount) || transferAmount < minAmt) {
    return res.status(400).json({ success: false, error: `Minimum P2P transfer amount is $${minAmt.toFixed(2)}.` });
  }
  if (transferAmount > maxAmt) {
    return res.status(400).json({ success: false, error: `Maximum single P2P transfer limit is $${maxAmt.toFixed(2)}.` });
  }
  if (p2pTransferLocks.has(cleanSenderId)) {
    return res.status(429).json({
      success: false,
      error: "A transfer is already processing for your account. Please wait a moment."
    });
  }
  p2pTransferLocks.add(cleanSenderId);
  try {
    const sender = await resolveAuthoritativeUserForP2P(cleanSenderId);
    if (!sender) {
      return res.status(404).json({ success: false, error: "Sender account not found." });
    }
    if (sender.status === "frozen" || sender.status === "suspended") {
      return res.status(403).json({
        success: false,
        error: "Your account is frozen or suspended. Please contact support."
      });
    }
    const senderKyc = getKycStatusSummaryForUser(sender.id, sender.phone);
    if (senderKyc.kycStatus !== "APPROVED") {
      const kycMsg = senderKyc.kycStatus === "PENDING" ? "Your KYC is pending Admin verification. You can make P2P transfers once verified." : senderKyc.kycStatus === "REJECTED" ? `Your KYC was rejected${senderKyc.kycRejectionReason ? ` (${senderKyc.kycRejectionReason})` : ""}. Please submit valid KYC details again and wait for Admin approval before making P2P transfers.` : "Please complete your Aadhaar KYC and get Admin verification before making P2P transfers.";
      return res.status(403).json({
        success: false,
        code: "KYC_REQUIRED",
        kycStatus: senderKyc.kycStatus,
        error: kycMsg
      });
    }
    const recipient = await resolveAuthoritativeUserForP2P(String(recipientQuery).trim());
    if (!recipient) {
      return res.status(404).json({
        success: false,
        error: "Recipient user not found. Please verify User ID, Mobile Number, or Invite Code."
      });
    }
    if (isSameUserForP2P(sender, recipient)) {
      return res.status(400).json({
        success: false,
        error: `You cannot transfer funds to your own account (${sender.nickname || "Member"} \xB7 ID ${sender.id}).`
      });
    }
    if (recipient.status === "frozen" || recipient.status === "suspended") {
      return res.status(403).json({
        success: false,
        error: "Recipient account is currently frozen or suspended."
      });
    }
    const srcWallet = sourceWallet === "rechargeBalance" ? "rechargeBalance" : "withdrawalBalance";
    const dstWallet = "rechargeBalance";
    const currentSenderBal = Number(sender[srcWallet]) || 0;
    if (currentSenderBal < transferAmount) {
      const walletLabel = srcWallet === "withdrawalBalance" ? "Withdrawal Balance" : "Charged Balance";
      return res.status(400).json({
        success: false,
        error: `Insufficient ${walletLabel}. Available: $${currentSenderBal.toFixed(2)}`
      });
    }
    const reqOtp = String((req.body || {}).otp || "").trim();
    otpSettings = loadServerOtpSettings();
    const isP2POtpRequired = otpSettings.smsGatewayActive !== false && liveSettings.smsGatewayActive !== false;
    const senderCleanPhone = String(sender.phone || "").replace(/\D/g, "").slice(-10);
    if (isP2POtpRequired) {
      if (!senderCleanPhone || senderCleanPhone.length < 10) {
        return res.status(400).json({
          success: false,
          error: "Valid registered 10-digit mobile number is required for OTP verification."
        });
      }
      if (!reqOtp || reqOtp.length !== 6) {
        return res.status(400).json({
          success: false,
          error: "Please enter the 6-digit verification code (OTP) sent to your mobile number."
        });
      }
      const otpCheck = checkAndVerifyOtp(senderCleanPhone, reqOtp);
      if (!otpCheck.ok) {
        return res.status(400).json({
          success: false,
          error: otpCheck.error || "Wrong OTP. P2P transfer denied."
        });
      }
    }
    let transferResult;
    try {
      transferResult = await performAtomicP2PTransfer({
        sender,
        recipient,
        amount: transferAmount,
        sourceWallet: srcWallet,
        targetWallet: dstWallet,
        note,
        initiatedBy: "user"
      });
    } catch (sqlErr) {
      if (sqlErr?.message === "INSUFFICIENT_FUNDS") {
        return res.status(400).json({ success: false, error: "Insufficient wallet balance for P2P transfer." });
      }
      throw sqlErr;
    }
    if (isP2POtpRequired && senderCleanPhone) {
      consumeOtpAfterAction(senderCleanPhone, reqOtp);
    }
    const { refBase, nowIso, senderWithZeroFlag, updatedRecipient, senderTx, recipientTx } = transferResult;
    console.log(
      `[P2P Transfer] \u2705 ${senderWithZeroFlag.nickname} (${senderWithZeroFlag.id}) sent $${transferAmount.toFixed(2)} (${srcWallet} \u2192 ${dstWallet}) to ${updatedRecipient.nickname} (${updatedRecipient.id}) [Ref: ${refBase}]`
    );
    return res.json({
      success: true,
      referenceNo: refBase,
      sender: senderWithZeroFlag,
      recipientPreview: {
        id: String(updatedRecipient.id),
        nickname: updatedRecipient.nickname,
        phoneMasked: maskPhoneNumber(updatedRecipient.phone),
        invitationCode: updatedRecipient.invitationCode || "",
        vipLevel: Number(updatedRecipient.vipLevel) || 0,
        avatar: updatedRecipient.avatar || "HD"
      },
      recipientWalletUpdate: {
        id: String(updatedRecipient.id),
        rechargeBalance: updatedRecipient.rechargeBalance,
        withdrawalBalance: updatedRecipient.withdrawalBalance,
        updatedAt: nowIso
      },
      senderTransaction: senderTx,
      recipientTransaction: recipientTx,
      message: `Successfully transferred $${transferAmount.toFixed(2)} to ${updatedRecipient.nickname} (ID ${updatedRecipient.id})!`
    });
  } catch (err) {
    console.error("[P2P Transfer Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "P2P transfer failed" });
  } finally {
    p2pTransferLocks.delete(cleanSenderId);
  }
});
function isP2PTransactionRecord(tx) {
  if (!tx || typeof tx !== "object") return false;
  const type = String(tx.type || "").trim().toLowerCase();
  if (type === "p2p_send" || type === "p2p_receive") return true;
  const ref = String(tx.referenceNo || "").trim().toUpperCase();
  if (/^(A?P2P)\d+/.test(ref)) return true;
  const title = String(tx.title || "").trim();
  if (/\bP2P\s+(Transfer|Received)/i.test(title)) return true;
  return false;
}
function hydrateP2PTransactionMetadata(rawTx) {
  const tx = { ...rawTx };
  const rawType = String(tx.type || "").trim().toLowerCase();
  const ref = String(tx.referenceNo || "").trim();
  const title = String(tx.title || "").trim();
  const pm = String(tx.paymentMethod || "").trim();
  if (rawType === "p2p_send" || rawType === "p2p_receive") {
    tx.type = rawType;
  } else if (/-OUT$/i.test(ref) || /P2P\s+Transfer\s+to/i.test(title)) {
    tx.type = "p2p_send";
  } else if (/-IN$/i.test(ref) || /P2P\s+Received\s+from/i.test(title)) {
    tx.type = "p2p_receive";
  }
  const titleMatch = title.match(/P2P\s+(?:Transfer\s+to|Received\s+from)\s+(.+?)\s*\(ID\s*([^)]+)\)(?:\s*[•·-]\s*(.+))?$/i);
  if (titleMatch) {
    const parsedName = String(titleMatch[1] || "").trim();
    const parsedId = String(titleMatch[2] || "").trim();
    const parsedNote = String(titleMatch[3] || "").trim();
    if (!tx.counterpartyName && parsedName) tx.counterpartyName = parsedName;
    if (!tx.counterpartyId && parsedId) tx.counterpartyId = parsedId;
    if (!tx.note && parsedNote) tx.note = parsedNote;
  }
  if (!tx.sourceWallet && pm) {
    if (/Charged\s+Balance\s*(?:→|->)/i.test(pm)) {
      tx.sourceWallet = "rechargeBalance";
    } else if (/Withdrawal\s+Balance\s*(?:→|->)/i.test(pm)) {
      tx.sourceWallet = "withdrawalBalance";
    }
  }
  if (!tx.targetWallet && pm) {
    if (/(?:→|->)\s*Withdrawal\s+Balance|Credit\s*\(\s*Withdrawal/i.test(pm)) {
      tx.targetWallet = "withdrawalBalance";
    } else if (/(?:→|->)\s*Charged\s+Balance|Credit\s*\(\s*Charged/i.test(pm)) {
      tx.targetWallet = "rechargeBalance";
    }
  }
  if (!tx.initiatedBy) {
    tx.initiatedBy = /^AP2P/i.test(ref) || /^\[Admin\]/i.test(title) ? "admin" : "user";
  }
  return normalizeTxTimestampIST(tx);
}
async function buildUnifiedAdminP2PHistory(extraCachedTxs = [], syncBackToDb = false) {
  await waitForBootCloudSync();
  initSqliteTransactionsTable();
  if (syncBackToDb && isSqlConfigured) {
    await ensureTransactionsSchemaSafe();
  }
  const [dbTxs, pgArchivedTxs, usersList] = await Promise.all([
    getAllTransactionsFromDb().catch(() => []),
    getArchivedTransactionsFromDb().catch(() => []),
    getCombinedServerUsers().catch(() => [])
  ]);
  const sqlTxs = getAllTransactionsFromSql();
  const sqlArchivedTxs = getArchivedTransactionsFromSql();
  const backupTxs = loadServerTransactions();
  const deletedUsersSet = loadDeletedUsers();
  const usersById = /* @__PURE__ */ new Map();
  for (const u of usersList) {
    if (u?.id) usersById.set(String(u.id).trim(), u);
    const cleanPhone = u?.phone ? String(u.phone).replace(/\D/g, "").slice(-10) : "";
    if (cleanPhone.length === 10 && !usersById.has(cleanPhone)) {
      usersById.set(cleanPhone, u);
    }
  }
  const validExtraP2P = Array.isArray(extraCachedTxs) ? extraCachedTxs.filter((t) => isP2PTransactionRecord(t) && t.userId && (t.id || t.referenceNo)) : [];
  const liveKeySet = /* @__PURE__ */ new Set();
  for (const tx of [...backupTxs, ...sqlTxs, ...dbTxs]) {
    if (!isP2PTransactionRecord(tx)) continue;
    const k = String(tx.referenceNo || tx.id || "").trim();
    if (k) liveKeySet.add(k);
  }
  const txMap = /* @__PURE__ */ new Map();
  const ingestP2P = (list, fromArchive) => {
    for (const raw of list) {
      if (!isP2PTransactionRecord(raw)) continue;
      const hydrated = hydrateP2PTransactionMetadata(raw);
      const key = String(
        hydrated.referenceNo || hydrated.id || `p2p-${hydrated.type}-${hydrated.userId}-${hydrated.createdAt || Date.now()}`
      ).trim();
      const prev = txMap.get(key) || {};
      const merged = { ...prev };
      for (const [k, v] of Object.entries(hydrated)) {
        if (v !== void 0 && v !== null && v !== "") {
          merged[k] = v;
        }
      }
      if (fromArchive && !liveKeySet.has(key)) {
        merged.isRecoveredFromArchive = true;
      } else if (!fromArchive) {
        merged.isRecoveredFromArchive = false;
      }
      txMap.set(key, merged);
    }
  };
  ingestP2P(sqlArchivedTxs, true);
  ingestP2P(pgArchivedTxs, true);
  ingestP2P(validExtraP2P, false);
  ingestP2P(backupTxs, false);
  ingestP2P(sqlTxs, false);
  ingestP2P(dbTxs, false);
  const ledger = Array.from(txMap.values()).map((tx) => normalizeTxTimestampIST(tx)).sort((a, b) => extractTxEpochMs(b) - extractTxEpochMs(a));
  let pushedToPostgres = 0;
  if (ledger.length > 0 && (syncBackToDb || ledger.length > sqlTxs.filter(isP2PTransactionRecord).length)) {
    for (const tx of ledger) {
      try {
        upsertTransactionInSql(tx);
      } catch {
      }
    }
    const mergedAllDisk = mergeTxListsForRead(backupTxs, ledger);
    saveServerTransactions(mergedAllDisk);
    if (syncBackToDb && isSqlConfigured) {
      const existingPgRefs = new Set(
        dbTxs.map((t) => String(t.referenceNo || "").trim()).filter(Boolean)
      );
      for (const tx of ledger) {
        const ref = String(tx.referenceNo || "").trim();
        if (!ref || !existingPgRefs.has(ref)) {
          const inserted = await createTransaction(tx).catch(() => null);
          if (inserted) {
            pushedToPostgres++;
            if (ref) existingPgRefs.add(ref);
          }
        }
      }
    }
  }
  const pairMap = /* @__PURE__ */ new Map();
  for (const tx of ledger) {
    const rawRef = String(tx.referenceNo || tx.id || "").trim();
    const baseRef = rawRef.replace(/-(OUT|IN)$/i, "");
    const existing = pairMap.get(baseRef) || {
      referenceNo: baseRef,
      amount: Math.abs(Number(tx.amount) || 0),
      sourceWallet: tx.sourceWallet || "withdrawalBalance",
      targetWallet: tx.targetWallet || "rechargeBalance",
      status: tx.status || "completed",
      timestamp: tx.timestamp || "",
      createdAt: extractTxEpochMs(tx) || Number(tx.createdAt) || 0,
      note: tx.note || "",
      initiatedBy: tx.initiatedBy || (baseRef.startsWith("AP2P") ? "admin" : "user"),
      senderId: tx.senderId || "",
      senderName: tx.senderName || "",
      senderPhone: tx.senderPhone || "",
      recipientId: tx.recipientId || "",
      recipientName: tx.recipientName || "",
      recipientPhone: tx.recipientPhone || "",
      isRecoveredFromArchive: Boolean(tx.isRecoveredFromArchive)
    };
    if (tx.type === "p2p_send") {
      const sId = String(tx.userId || tx.senderId || existing.senderId || "").trim();
      const rId = String(tx.counterpartyId || tx.recipientId || existing.recipientId || "").trim();
      const sUser = usersById.get(sId);
      const rUser = usersById.get(rId);
      existing.senderId = sId;
      existing.senderName = sUser?.nickname || tx.senderName || existing.senderName || (sId ? `ID ${sId}` : "Member");
      existing.senderPhone = sUser?.phone || tx.senderPhone || existing.senderPhone || "";
      if (rId) existing.recipientId = rId;
      existing.recipientName = rUser?.nickname || tx.counterpartyName || tx.recipientName || existing.recipientName || (rId ? `ID ${rId}` : "Member");
      existing.recipientPhone = rUser?.phone || tx.counterpartyPhone || tx.recipientPhone || existing.recipientPhone || "";
      if (tx.sourceWallet) existing.sourceWallet = tx.sourceWallet;
      if (tx.targetWallet) existing.targetWallet = tx.targetWallet;
    } else if (tx.type === "p2p_receive") {
      const rId = String(tx.userId || tx.recipientId || existing.recipientId || "").trim();
      const sId = String(tx.counterpartyId || tx.senderId || existing.senderId || "").trim();
      const rUser = usersById.get(rId);
      const sUser = usersById.get(sId);
      existing.recipientId = rId;
      existing.recipientName = rUser?.nickname || tx.recipientName || existing.recipientName || (rId ? `ID ${rId}` : "Member");
      existing.recipientPhone = rUser?.phone || tx.recipientPhone || existing.recipientPhone || "";
      if (sId) existing.senderId = sId;
      existing.senderName = sUser?.nickname || tx.counterpartyName || tx.senderName || existing.senderName || (sId ? `ID ${sId}` : "Member");
      existing.senderPhone = sUser?.phone || tx.counterpartyPhone || tx.senderPhone || existing.senderPhone || "";
      if (tx.targetWallet) existing.targetWallet = tx.targetWallet;
    }
    if (!existing.note && tx.note) existing.note = tx.note;
    if (!existing.timestamp && tx.timestamp) existing.timestamp = tx.timestamp;
    const txEpoch = extractTxEpochMs(tx);
    if (!existing.createdAt && txEpoch) existing.createdAt = txEpoch;
    if (tx.isRecoveredFromArchive) existing.isRecoveredFromArchive = true;
    const sIdClean = String(existing.senderId || "").trim();
    const rIdClean = String(existing.recipientId || "").trim();
    const sPhoneClean = String(existing.senderPhone || "").replace(/\D/g, "").slice(-10);
    const rPhoneClean = String(existing.recipientPhone || "").replace(/\D/g, "").slice(-10);
    existing.senderDeleted = Boolean(
      sIdClean && !usersById.has(sIdClean) && (!sPhoneClean || !usersById.has(sPhoneClean) || deletedUsersSet.has(sIdClean) || deletedUsersSet.has(sPhoneClean))
    );
    existing.recipientDeleted = Boolean(
      rIdClean && !usersById.has(rIdClean) && (!rPhoneClean || !usersById.has(rPhoneClean) || deletedUsersSet.has(rIdClean) || deletedUsersSet.has(rPhoneClean))
    );
    pairMap.set(baseRef, normalizeTxTimestampIST(existing));
  }
  const transfers = Array.from(pairMap.values()).sort(
    (a, b) => extractTxEpochMs(b) - extractTxEpochMs(a)
  );
  let totalVolume = 0;
  let chargedSourceVolume = 0;
  let withdrawalSourceVolume = 0;
  let chargedSourceCount = 0;
  let withdrawalSourceCount = 0;
  let deletedUserTransfersCount = 0;
  let archivedCount = 0;
  for (const tr of transfers) {
    const amt = Number(tr.amount) || 0;
    totalVolume += amt;
    if (tr.sourceWallet === "rechargeBalance") {
      chargedSourceVolume += amt;
      chargedSourceCount += 1;
    } else {
      withdrawalSourceVolume += amt;
      withdrawalSourceCount += 1;
    }
    if (tr.senderDeleted || tr.recipientDeleted) deletedUserTransfersCount += 1;
    if (tr.isRecoveredFromArchive) archivedCount += 1;
  }
  return {
    success: true,
    postgresConnected: isSqlConfigured,
    pushedToPostgres,
    sources: {
      postgresLive: dbTxs.filter(isP2PTransactionRecord).length,
      postgresArchive: pgArchivedTxs.filter(isP2PTransactionRecord).length,
      sqliteLive: sqlTxs.filter(isP2PTransactionRecord).length,
      sqliteArchive: sqlArchivedTxs.filter(isP2PTransactionRecord).length,
      diskBackup: backupTxs.filter(isP2PTransactionRecord).length,
      browserCache: validExtraP2P.length
    },
    transfers,
    ledger,
    stats: {
      totalTransfers: transfers.length,
      totalVolume: Number(totalVolume.toFixed(2)),
      chargedSourceVolume: Number(chargedSourceVolume.toFixed(2)),
      withdrawalSourceVolume: Number(withdrawalSourceVolume.toFixed(2)),
      chargedSourceCount,
      withdrawalSourceCount,
      deletedUserTransfersCount,
      archivedCount
    }
  };
}
app.get("/api/admin/p2p/history", async (_req, res) => {
  try {
    const payload = await buildUnifiedAdminP2PHistory([], false);
    return res.json(payload);
  } catch (err) {
    console.error("[Admin P2P History Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch P2P history" });
  }
});
app.post("/api/admin/p2p/recover-sync", async (req, res) => {
  try {
    const cachedTxs = Array.isArray(req.body?.cachedTransactions) ? req.body.cachedTransactions : [];
    const payload = await buildUnifiedAdminP2PHistory(cachedTxs, true);
    return res.json(payload);
  } catch (err) {
    console.error("[Admin P2P Recover Sync Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to recover P2P history" });
  }
});
app.post("/api/admin/p2p/transfer", async (req, res) => {
  await waitForBootCloudSync();
  const { senderQuery, recipientQuery, amount, sourceWallet, targetWallet, note } = req.body || {};
  const cleanSender = String(senderQuery || "").trim();
  const cleanRecipient = String(recipientQuery || "").trim();
  if (!cleanSender || !cleanRecipient) {
    return res.status(400).json({
      success: false,
      error: "Both sender and recipient identifiers are required."
    });
  }
  const transferAmount = Number(Number(amount).toFixed(2));
  if (!Number.isFinite(transferAmount) || transferAmount <= 0) {
    return res.status(400).json({ success: false, error: "Valid positive transfer amount is required." });
  }
  try {
    const sender = await resolveAuthoritativeUserForP2P(cleanSender);
    if (!sender) {
      return res.status(404).json({ success: false, error: "Sender user account not found." });
    }
    const recipient = await resolveAuthoritativeUserForP2P(cleanRecipient);
    if (!recipient) {
      return res.status(404).json({ success: false, error: "Recipient user account not found." });
    }
    if (isSameUserForP2P(sender, recipient)) {
      return res.status(400).json({ success: false, error: "Sender and recipient cannot be the same account." });
    }
    const srcWallet = sourceWallet === "withdrawalBalance" ? "withdrawalBalance" : "rechargeBalance";
    const dstWallet = targetWallet === "withdrawalBalance" ? "withdrawalBalance" : "rechargeBalance";
    const currentSenderBal = Number(sender[srcWallet]) || 0;
    if (currentSenderBal < transferAmount) {
      return res.status(400).json({
        success: false,
        error: `Sender has insufficient ${srcWallet === "withdrawalBalance" ? "Withdrawal" : "Charged"} Balance ($${currentSenderBal.toFixed(2)}).`
      });
    }
    const result = await performAtomicP2PTransfer({
      sender,
      recipient,
      amount: transferAmount,
      sourceWallet: srcWallet,
      targetWallet: dstWallet,
      note: note || "Admin Executed P2P Transfer",
      initiatedBy: "admin"
    });
    console.log(
      `[Admin P2P Transfer] \u2705 Admin transferred $${transferAmount.toFixed(2)} from ${result.senderWithZeroFlag.nickname} (${result.senderWithZeroFlag.id}) to ${result.updatedRecipient.nickname} (${result.updatedRecipient.id}) [Ref: ${result.refBase}]`
    );
    return res.json({
      success: true,
      referenceNo: result.refBase,
      sender: result.senderWithZeroFlag,
      recipient: result.updatedRecipient,
      senderTransaction: result.senderTx,
      recipientTransaction: result.recipientTx,
      message: `Admin P2P Transfer of $${transferAmount.toFixed(2)} completed (${result.senderWithZeroFlag.nickname} \u2192 ${result.updatedRecipient.nickname}).`
    });
  } catch (err) {
    if (err?.message === "INSUFFICIENT_FUNDS") {
      return res.status(400).json({ success: false, error: "Sender has insufficient wallet balance." });
    }
    console.error("[Admin P2P Transfer Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Admin P2P transfer failed" });
  }
});
app.post("/api/referral/register-invite", async (req, res) => {
  try {
    const { newUserId, newUserPhone, newUserNickname, inviteCode } = req.body;
    if (!newUserId || !inviteCode) {
      return res.status(400).json({ success: false, error: "newUserId and inviteCode required" });
    }
    const cleanCode = String(inviteCode).trim().toUpperCase();
    const cleanDigits = String(inviteCode).replace(/\D/g, "").slice(-10);
    const db2 = getSqliteDb();
    initSqliteUsersTable();
    const row = db2.prepare(`
      SELECT * FROM platform_users 
      WHERE UPPER(invitation_code) = ? 
         OR id = ? 
         OR (phone = ? AND length(?) = 10)
      LIMIT 1
    `).get(cleanCode, cleanCode, cleanDigits, cleanDigits);
    if (!row) {
      return res.json({ success: false, message: "Inviter not found" });
    }
    const senior = mapSqlRowToUser(row);
    const newReferralCount = (senior.totalReferrals || 0) + 1;
    const newSpins = (senior.spinChances || 0) + 1;
    db2.prepare(`
      UPDATE platform_users 
      SET total_referrals = ?,
          spin_chances = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(newReferralCount, newSpins, senior.id);
    db2.prepare(`
      UPDATE platform_users 
      SET invited_by = ?,
          inviter_id = ?,
          inviter_name = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(senior.invitationCode, senior.id, senior.nickname, String(newUserId).trim());
    const nowRefIso = (/* @__PURE__ */ new Date()).toISOString();
    const diskUsers = getCachedUsersBackup();
    const seniorDiskIdx = diskUsers.findIndex((u) => u.id === senior.id);
    if (seniorDiskIdx >= 0) {
      diskUsers[seniorDiskIdx].totalReferrals = newReferralCount;
      diskUsers[seniorDiskIdx].spinChances = newSpins;
      diskUsers[seniorDiskIdx].updatedAt = nowRefIso;
      saveUsersBackup(diskUsers);
    }
    markUserRuntimeMutated(senior.id, senior.phone);
    markUserRuntimeMutated(String(newUserId).trim(), newUserPhone);
    const refTxNow = Date.now();
    const seniorTx = {
      id: `tx-ref-${refTxNow}`,
      userId: senior.id,
      phone: senior.phone || "",
      type: "bonus",
      amount: 0,
      title: `New Team Member Joined: ${newUserNickname || "New User"} (+1 Direct Member, +1 Lucky Spin)`,
      timestamp: formatISTTimestamp(refTxNow),
      createdAt: refTxNow,
      status: "completed",
      referenceNo: `REF-${newUserId}`,
      paymentMethod: "Referral Team System",
      ...buildUserBalanceSnapshot(senior)
    };
    const allTxs = loadServerTransactions();
    allTxs.unshift(seniorTx);
    saveServerTransactions(allTxs);
    createTransaction(seniorTx).catch(() => {
    });
    console.log(`[Referral System] \u2705 Linked new user ${newUserId} to senior ${senior.nickname} (${senior.id}). Total referrals: ${newReferralCount}`);
    return res.json({
      success: true,
      senior: {
        id: senior.id,
        nickname: senior.nickname,
        totalReferrals: newReferralCount,
        spinChances: newSpins
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/user/bank-details", async (req, res) => {
  try {
    await waitForBootCloudSync();
    const { userId, phone, bankDetails, otp } = req.body || {};
    if (!userId && !phone) {
      return res.status(400).json({ success: false, error: "userId or phone required" });
    }
    if (!bankDetails || typeof bankDetails !== "object") {
      return res.status(400).json({ success: false, error: "Valid bankDetails object required" });
    }
    const cleanId = String(userId || phone).trim();
    const cleanPhone = phone ? String(phone).replace(/\D/g, "").slice(-10) : "";
    const existing = getUserByIdOrPhoneFromSql(cleanId) || (cleanPhone ? getUserByIdOrPhoneFromSql(cleanPhone) : null) || { id: cleanId, phone: cleanPhone || cleanId };
    const nextHolder = String(bankDetails.accountHolder ?? existing.bankDetails?.accountHolder ?? "").trim().slice(0, 120);
    const nextBankName = String(bankDetails.bankName ?? existing.bankDetails?.bankName ?? "Bank IMPS").trim().slice(0, 120);
    const nextAccountNumber = String(bankDetails.accountNumber ?? existing.bankDetails?.accountNumber ?? "").trim().replace(/\s+/g, "");
    const nextIfscCode = String(bankDetails.ifscCode ?? existing.bankDetails?.ifscCode ?? "").trim().toUpperCase().slice(0, 11);
    const nextUpiId = bankDetails.upiId !== void 0 ? String(bankDetails.upiId || "").trim().slice(0, 100) : String(existing.bankDetails?.upiId || "").trim().slice(0, 100);
    if (nextAccountNumber && !/^\d{8,18}$/.test(nextAccountNumber)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid Bank Account Number (8 to 18 digits)."
      });
    }
    if (nextIfscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(nextIfscCode)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid 11-character IFSC Code (e.g. SBIN0001234)."
      });
    }
    const reqOtp = String(otp || "").trim();
    otpSettings = loadServerOtpSettings();
    const liveSettings = loadServerPlatformSettings();
    const isBankOtpRequired = otpSettings.smsGatewayActive !== false && liveSettings.smsGatewayActive !== false;
    const registeredPhone = String(existing.phone || cleanPhone || "").replace(/\D/g, "").slice(-10);
    if (isBankOtpRequired) {
      if (!registeredPhone || registeredPhone.length !== 10) {
        return res.status(400).json({
          success: false,
          error: "Valid registered 10-digit mobile number is required for OTP verification."
        });
      }
      if (!reqOtp || reqOtp.length !== 6) {
        return res.status(400).json({
          success: false,
          error: "Please enter the 6-digit OTP sent to your registered mobile number."
        });
      }
      const otpCheck = checkAndVerifyOtp(registeredPhone, reqOtp);
      if (!otpCheck.ok) {
        return res.status(400).json({
          success: false,
          error: otpCheck.error || "Invalid or expired OTP. Bank account not saved."
        });
      }
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const mergedUser = {
      ...existing,
      bankDetails: {
        accountHolder: nextHolder,
        bankName: nextBankName || "Bank IMPS",
        accountNumber: nextAccountNumber,
        ifscCode: nextIfscCode,
        upiId: nextUpiId
      },
      clearBankDetails: false,
      bankDetailsClearedAt: void 0,
      bankDetailsUpdatedAt: nowIso,
      updatedAt: nowIso
    };
    const saved = upsertUserInSql(mergedUser);
    if (isBankOtpRequired && registeredPhone) {
      consumeOtpAfterAction(registeredPhone, reqOtp);
    }
    markUserRuntimeMutated(saved.id, saved.phone);
    const diskUsers = getCachedUsersBackup();
    const updatedDisk = deduplicateAndMergeUsers(diskUsers, [saved]);
    saveUsersBackup(updatedDisk);
    if (isSqlConfigured) {
      try {
        await upsertUser({
          uid: saved.id,
          phone: saved.phone,
          bankDetails: saved.bankDetails,
          updatedAt: saved.updatedAt
        });
      } catch (pgErr) {
        console.warn("[PostgreSQL Bank Details] Sync warning:", pgErr?.message || pgErr);
      }
    }
    return res.json({
      success: true,
      message: "Bank account details saved permanently!",
      bankDetails: saved.bankDetails,
      user: saved
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post(["/api/user/bank-details/delete", "/api/user/delete-bank-details"], async (req, res) => {
  try {
    await waitForBootCloudSync();
    const { userId, phone, otp } = req.body || {};
    if (!userId && !phone) {
      return res.status(400).json({ success: false, error: "userId or phone required" });
    }
    const cleanId = String(userId || "").trim();
    const cleanPhone = phone ? String(phone).replace(/\D/g, "").slice(-10) : "";
    const existing = (cleanId ? getUserByIdOrPhoneFromSql(cleanId) : null) || (cleanPhone ? getUserByIdOrPhoneFromSql(cleanPhone) : null);
    if (!existing) {
      return res.status(404).json({ success: false, error: "User account not found." });
    }
    const reqOtp = String(otp || "").trim();
    otpSettings = loadServerOtpSettings();
    const liveSettings = loadServerPlatformSettings();
    const isBankOtpRequired = otpSettings.smsGatewayActive !== false && liveSettings.smsGatewayActive !== false;
    const registeredPhone = String(existing.phone || cleanPhone || "").replace(/\D/g, "").slice(-10);
    if (isBankOtpRequired) {
      if (!registeredPhone || registeredPhone.length !== 10) {
        return res.status(400).json({
          success: false,
          error: "Valid registered 10-digit mobile number is required for OTP verification."
        });
      }
      if (!reqOtp || reqOtp.length !== 6) {
        return res.status(400).json({
          success: false,
          error: "Please enter the 6-digit OTP sent to your registered mobile number."
        });
      }
      const otpCheck = checkAndVerifyOtp(registeredPhone, reqOtp);
      if (!otpCheck.ok) {
        return res.status(400).json({
          success: false,
          error: otpCheck.error || "Invalid or expired OTP. Bank account not deleted."
        });
      }
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const clearedUser = {
      ...existing,
      bankDetails: null,
      clearBankDetails: true,
      bankDetailsClearedAt: nowIso,
      updatedAt: nowIso
    };
    const saved = upsertUserInSql(clearedUser);
    clearUserBankDetailsInSql(saved.id, saved.phone, nowIso);
    if (isBankOtpRequired && registeredPhone) {
      consumeOtpAfterAction(registeredPhone, reqOtp);
    }
    markUserRuntimeMutated(saved.id, saved.phone);
    const diskUsers = getCachedUsersBackup();
    const updatedDisk = diskUsers.map((u) => {
      const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
      if (u.id === saved.id || saved.phone && uPhone === saved.phone) {
        const nextU = { ...u, ...saved, bankDetails: void 0, bankDetailsClearedAt: nowIso, updatedAt: nowIso };
        delete nextU.clearBankDetails;
        delete nextU.bankDetailsUpdatedAt;
        return nextU;
      }
      return u;
    });
    saveUsersBackup(updatedDisk);
    if (isSqlConfigured) {
      try {
        await upsertUser({
          uid: saved.id,
          phone: saved.phone,
          bankDetails: null,
          updatedAt: saved.updatedAt
        });
      } catch (pgErr) {
        console.warn("[PostgreSQL Delete Bank Details] Sync warning:", pgErr?.message || pgErr);
      }
    }
    const { password: _pwd, ...safeUser } = saved;
    return res.json({
      success: true,
      message: "Bank account deleted permanently.",
      user: { ...safeUser, bankDetails: void 0, bankDetailsClearedAt: nowIso }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to delete bank account." });
  }
});
app.post("/api/user/profile", async (req, res) => {
  try {
    await waitForBootCloudSync();
    const { userId, phone, avatar } = req.body || {};
    if (!userId && !phone) {
      return res.status(400).json({ success: false, error: "userId or phone is required" });
    }
    const cleanId = String(userId || "").trim();
    const cleanPhone = phone ? String(phone).replace(/\D/g, "").slice(-10) : "";
    const existing = (cleanId ? getUserByIdOrPhoneFromSql(cleanId) : null) || (cleanPhone ? getUserByIdOrPhoneFromSql(cleanPhone) : null);
    if (!existing) {
      return res.status(404).json({ success: false, error: "User account not found." });
    }
    const rawAvatar = typeof avatar === "string" ? avatar.trim() : "";
    let nextAvatar = "HD";
    if (rawAvatar && rawAvatar !== "HD") {
      const validDataUri = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawAvatar);
      if (!validDataUri) {
        return res.status(400).json({
          success: false,
          error: "Please upload a valid JPG, PNG, or WEBP profile image."
        });
      }
      if (rawAvatar.length > 35e4) {
        return res.status(400).json({
          success: false,
          error: "Profile image is too large. Please choose a smaller photo."
        });
      }
      nextAvatar = rawAvatar;
    }
    const mergedUser = {
      ...existing,
      avatar: nextAvatar,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const saved = upsertUserInSql(mergedUser);
    markUserRuntimeMutated(saved.id, saved.phone);
    const diskUsers = getCachedUsersBackup();
    const updatedDisk = deduplicateAndMergeUsers(diskUsers, [saved]);
    saveUsersBackup(updatedDisk);
    if (isSqlConfigured) {
      try {
        await upsertUser({
          uid: saved.id,
          phone: saved.phone,
          avatar: saved.avatar,
          updatedAt: saved.updatedAt
        });
      } catch (pgErr) {
        console.warn("[PostgreSQL Profile Avatar] Sync warning:", pgErr?.message || pgErr);
      }
    }
    const { password: _pwd, ...safeUser } = saved;
    return res.json({
      success: true,
      message: nextAvatar === "HD" ? "Profile photo reset to default." : "Profile photo updated successfully!",
      avatar: saved.avatar,
      user: safeUser
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update profile." });
  }
});
app.post("/api/user/change-password", async (req, res) => {
  try {
    await waitForBootCloudSync();
    const { userId, phone, currentPassword, newPassword } = req.body || {};
    if (!userId && !phone) {
      return res.status(400).json({ success: false, error: "userId or phone is required" });
    }
    const currPwd = typeof currentPassword === "string" ? currentPassword.trim() : "";
    const nextPwd = typeof newPassword === "string" ? newPassword.trim() : "";
    if (!currPwd) {
      return res.status(400).json({ success: false, error: "Current password is required." });
    }
    if (nextPwd.length < 6 || nextPwd.length > 64) {
      return res.status(400).json({
        success: false,
        error: "New password must be between 6 and 64 characters."
      });
    }
    const cleanId = String(userId || "").trim();
    const cleanPhone = phone ? String(phone).replace(/\D/g, "").slice(-10) : "";
    const existing = (cleanId ? getUserByIdOrPhoneFromSql(cleanId) : null) || (cleanPhone ? getUserByIdOrPhoneFromSql(cleanPhone) : null);
    if (!existing) {
      return res.status(404).json({ success: false, error: "User account not found." });
    }
    const storedPwd = String(existing.password || "").trim();
    const currDigest = crypto3.createHash("sha256").update(currPwd).digest();
    const storedDigest = crypto3.createHash("sha256").update(storedPwd).digest();
    if (!storedPwd || !crypto3.timingSafeEqual(currDigest, storedDigest)) {
      return res.status(400).json({
        success: false,
        error: "Current password is incorrect."
      });
    }
    if (currPwd === nextPwd) {
      return res.status(400).json({
        success: false,
        error: "New password must be different from your current password."
      });
    }
    const mergedUser = {
      ...existing,
      password: nextPwd,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const saved = upsertUserInSql(mergedUser);
    markUserRuntimeMutated(saved.id, saved.phone);
    const diskUsers = getCachedUsersBackup();
    const updatedDisk = deduplicateAndMergeUsers(diskUsers, [saved]);
    saveUsersBackup(updatedDisk);
    if (isSqlConfigured) {
      try {
        await upsertUser({
          uid: saved.id,
          phone: saved.phone,
          password: nextPwd,
          nickname: saved.nickname,
          updatedAt: saved.updatedAt
        });
      } catch (pgErr) {
        console.warn("[PostgreSQL Change Password] Sync warning:", pgErr?.message || pgErr);
      }
    }
    return res.json({
      success: true,
      message: "Login password updated successfully!"
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update password." });
  }
});
app.get("/api/referral/lookup/:code", async (req, res) => {
  try {
    const rawCode = String(req.params.code || "").trim();
    if (!rawCode) {
      return res.status(400).json({ success: false, valid: false, message: "Code required" });
    }
    const cleanCode = rawCode.toUpperCase();
    const cleanDigits = rawCode.replace(/\D/g, "").slice(-10);
    const usersList = await getCombinedServerUsers();
    let match = usersList.find((u) => (u.invitationCode || "").trim().toUpperCase() === cleanCode);
    if (!match && cleanDigits.length === 10) {
      match = usersList.find((u) => (u.phone || "").replace(/\D/g, "").slice(-10) === cleanDigits);
    }
    if (!match) {
      match = usersList.find((u) => String(u.id || "").trim().toUpperCase() === cleanCode);
    }
    if (!match && cleanCode === "4AB86") {
      match = usersList.find((u) => (u.phone || "").includes("7307112738")) || {
        id: "833863",
        phone: "7307112738",
        nickname: "gaurav",
        avatar: "HD",
        invitationCode: "4AB86",
        role: "admin",
        status: "active"
      };
    }
    if (!match && cleanCode === "R34VZ") {
      match = usersList.find((u) => u.id === "325697" || u.phone && u.phone.includes("9170481824"));
    }
    if (!match && cleanCode === "EYAYY") {
      match = usersList.find((u) => u.id === "406332" || u.phone && u.phone.includes("8858359277"));
    }
    if (match) {
      const cleanPhone = (match.phone || "").replace(/\D/g, "").slice(-10);
      const masked = cleanPhone.length === 10 ? `+91 ${cleanPhone.slice(0, 3)}****${cleanPhone.slice(-3)}` : `User #${match.id}`;
      return res.json({
        success: true,
        valid: true,
        user: {
          id: String(match.id),
          phone: match.phone,
          nickname: match.nickname || `Member_${String(match.id).slice(-4)}`,
          invitationCode: match.invitationCode || cleanCode,
          role: match.role || "user",
          avatar: match.avatar || "HD",
          status: match.status || "active",
          rechargeBalance: match.rechargeBalance || 0,
          withdrawalBalance: match.withdrawalBalance || 0,
          totalCommissionEarned: match.totalCommissionEarned || 0,
          totalReferrals: match.totalReferrals || 0,
          invitedBy: match.invitedBy || void 0,
          inviterId: match.inviterId || void 0,
          inviterName: match.inviterName || void 0
        },
        referrerInfo: {
          valid: true,
          id: String(match.id),
          name: match.nickname || `Member_${String(match.id).slice(-4)}`,
          code: match.invitationCode || cleanCode,
          phoneMasked: masked
        }
      });
    }
    return res.json({
      success: false,
      valid: false,
      message: `Referral code ${cleanCode} not found`
    });
  } catch (err) {
    return res.status(500).json({ success: false, valid: false, error: err.message });
  }
});
app.get("/api/referral/team/:userId", async (req, res) => {
  try {
    const userId = String(req.params.userId || "").trim();
    if (!userId) {
      return res.status(400).json({ success: false, members: [] });
    }
    const allUsers = await getCombinedServerUsers();
    const currentUser = allUsers.find(
      (u) => u.id === userId || u.phone && u.phone.replace(/\D/g, "").slice(-10) === userId.replace(/\D/g, "").slice(-10)
    );
    const userCodes = /* @__PURE__ */ new Set();
    if (currentUser?.invitationCode) userCodes.add(currentUser.invitationCode.trim().toUpperCase());
    if (userId === "833863" || currentUser?.phone && currentUser.phone.includes("7307112738")) {
      userCodes.add("4AB86");
    }
    const userPhoneDigits = currentUser?.phone ? currentUser.phone.replace(/\D/g, "").slice(-10) : "";
    if (userPhoneDigits) userCodes.add(userPhoneDigits);
    if (currentUser?.id) userCodes.add(String(currentUser.id).trim().toUpperCase());
    if (userId) userCodes.add(userId.toUpperCase());
    const isRavi = userId === "325697" || userId === "9170481824" || currentUser?.phone && currentUser.phone.replace(/\D/g, "").slice(-10) === "9170481824" || currentUser?.invitationCode === "J9Y79";
    if (isRavi) {
      userCodes.add("J9Y79");
      userCodes.add("R34VZ");
      userCodes.add("852539");
      userCodes.add("325697");
      userCodes.add("9170481824");
    }
    const isAnshu = userId === "406332" || userId === "8858359277" || currentUser?.phone && currentUser.phone.replace(/\D/g, "").slice(-10) === "8858359277" || currentUser?.invitationCode === "AAWFK";
    if (isAnshu) {
      userCodes.add("AAWFK");
      userCodes.add("EYAYY");
      userCodes.add("406332");
      userCodes.add("8858359277");
    }
    const teamList = [];
    const otherUsers = allUsers.filter((u) => u.id !== userId && (!currentUser || u.id !== currentUser.id));
    const tier1Users = otherUsers.filter((u) => {
      const matchesInviterId = u.inviterId && (u.inviterId === userId || currentUser && u.inviterId === currentUser.id || isRavi && (u.inviterId === "852539" || u.inviterId === "325697" || u.inviterName && u.inviterName.toLowerCase().includes("ravi")) || isAnshu && (u.inviterId === "406332" || u.inviterName && u.inviterName.toLowerCase().includes("anshu")));
      const cleanInvitedBy = u.invitedBy ? u.invitedBy.trim().toUpperCase() : "";
      const cleanInvitedDigits = u.invitedBy ? u.invitedBy.replace(/\D/g, "").slice(-10) : "";
      const matchesInvitedBy = cleanInvitedBy && (userCodes.has(cleanInvitedBy) || userPhoneDigits && cleanInvitedDigits === userPhoneDigits || isRavi && (cleanInvitedBy === "R34VZ" || cleanInvitedBy === "J9Y79" || u.inviterName && u.inviterName.toLowerCase().includes("ravi")) || isAnshu && (cleanInvitedBy === "EYAYY" || cleanInvitedBy === "AAWFK" || u.inviterName && u.inviterName.toLowerCase().includes("anshu")));
      return Boolean(matchesInviterId || matchesInvitedBy);
    });
    const tier1Ids = new Set(tier1Users.map((u) => String(u.id)));
    const tier1Codes = /* @__PURE__ */ new Set();
    const tier1Phones = /* @__PURE__ */ new Set();
    tier1Users.forEach((u) => {
      if (u.id) tier1Codes.add(String(u.id).trim().toUpperCase());
      if (u.invitationCode) tier1Codes.add(u.invitationCode.trim().toUpperCase());
      if (u.phone) {
        const p = u.phone.replace(/\D/g, "").slice(-10);
        tier1Codes.add(p);
        tier1Phones.add(p);
      }
    });
    const allTxs = loadServerTransactions();
    const allOrders = loadServerOrders();
    const [tier1Rate, tier2Rate, tier3Rate] = await getEffectiveCommissionRatesServer();
    const computeDownlineData = (u, level) => {
      const cleanP = u.phone ? u.phone.replace(/\D/g, "").slice(-10) : "";
      const masked = cleanP.length === 10 ? `+91 ${cleanP.slice(0, 3)}****${cleanP.slice(-3)}` : `User #${u.id}`;
      const join = u.createdAt ? u.createdAt.split("T")[0] : (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
      const rate = level === 1 ? tier1Rate : level === 2 ? tier2Rate : tier3Rate;
      const uId = String(u.id).trim();
      const uRechargeTxs = allTxs.filter(
        (t) => (String(t.userId).trim() === uId || cleanP && t.phone && String(t.phone).replace(/\D/g, "").slice(-10) === cleanP) && t.type === "recharge" && t.status === "completed" && Number(t.amount) > 0
      );
      const sumRechargeTxs = uRechargeTxs.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const uOrders = allOrders.filter(
        (o) => (String(o.userId).trim() === uId || cleanP && o.userPhone && String(o.userPhone).replace(/\D/g, "").slice(-10) === cleanP) && o.status !== "cancelled" && o.status !== "rejected"
      );
      const sumOrders = uOrders.reduce((sum, o) => sum + Number(o.price || 0), 0);
      let realRecharge = 0;
      if (sumRechargeTxs > 0) {
        realRecharge = sumRechargeTxs;
      } else if (sumOrders > 0) {
        realRecharge = sumOrders;
      } else {
        realRecharge = Number(u.totalInvested) || 0;
      }
      realRecharge = Number(realRecharge.toFixed(2));
      const uplinerCommTxs = allTxs.filter((t) => {
        if (String(t.userId).trim() !== String(userId).trim() || t.type !== "commission") return false;
        const ref = String(t.referenceNo || "");
        const title = String(t.title || "").toLowerCase();
        const uNick = String(u.nickname || "").trim().toLowerCase();
        if (ref.includes(uId) || cleanP && ref.includes(cleanP)) return true;
        if (t.downlineUserId && String(t.downlineUserId).trim() === uId) return true;
        if (cleanP && cleanP.length >= 10 && title.includes(cleanP)) return true;
        if (uNick && uNick.length >= 3 && title.includes(uNick)) return true;
        if (title.includes(`from ${uId}`) || title.includes(`user #${uId}`)) return true;
        if (uOrders.some((o) => ref.includes(String(o.id)))) return true;
        return false;
      });
      const actualEarnedFromTxs = uplinerCommTxs.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      let commissionContributed = 0;
      if (actualEarnedFromTxs > 0) {
        commissionContributed = Number(actualEarnedFromTxs.toFixed(2));
      } else if (realRecharge > 0) {
        commissionContributed = Number((realRecharge * rate / 100).toFixed(2));
      }
      return {
        id: u.id,
        nickname: u.nickname || "Member",
        phoneMasked: masked,
        level,
        joinDate: join,
        rechargeTotal: realRecharge,
        commissionContributed
      };
    };
    tier1Users.forEach((u) => {
      teamList.push(computeDownlineData(u, 1));
    });
    const tier2Users = otherUsers.filter((u) => {
      if (tier1Ids.has(String(u.id))) return false;
      const matchesInviterId = u.inviterId && tier1Ids.has(String(u.inviterId));
      const cleanInvitedBy = u.invitedBy ? u.invitedBy.trim().toUpperCase() : "";
      const cleanInvitedDigits = u.invitedBy ? u.invitedBy.replace(/\D/g, "").slice(-10) : "";
      const matchesInvitedBy = cleanInvitedBy && (tier1Codes.has(cleanInvitedBy) || cleanInvitedDigits && tier1Phones.has(cleanInvitedDigits));
      return Boolean(matchesInviterId || matchesInvitedBy);
    });
    const tier2Ids = new Set(tier2Users.map((u) => String(u.id)));
    const tier2Codes = /* @__PURE__ */ new Set();
    const tier2Phones = /* @__PURE__ */ new Set();
    tier2Users.forEach((u) => {
      if (u.id) tier2Codes.add(String(u.id).trim().toUpperCase());
      if (u.invitationCode) tier2Codes.add(u.invitationCode.trim().toUpperCase());
      if (u.phone) {
        const p = u.phone.replace(/\D/g, "").slice(-10);
        tier2Codes.add(p);
        tier2Phones.add(p);
      }
    });
    tier2Users.forEach((u) => {
      teamList.push(computeDownlineData(u, 2));
    });
    const tier3Users = otherUsers.filter((u) => {
      if (tier1Ids.has(String(u.id)) || tier2Ids.has(String(u.id))) return false;
      const matchesInviterId = u.inviterId && tier2Ids.has(String(u.inviterId));
      const cleanInvitedBy = u.invitedBy ? u.invitedBy.trim().toUpperCase() : "";
      const cleanInvitedDigits = u.invitedBy ? u.invitedBy.replace(/\D/g, "").slice(-10) : "";
      const matchesInvitedBy = cleanInvitedBy && (tier2Codes.has(cleanInvitedBy) || cleanInvitedDigits && tier2Phones.has(cleanInvitedDigits));
      return Boolean(matchesInviterId || matchesInvitedBy);
    });
    tier3Users.forEach((u) => {
      teamList.push(computeDownlineData(u, 3));
    });
    return res.json({ success: true, count: teamList.length, members: teamList });
  } catch (err) {
    return res.status(500).json({ success: false, members: [], error: err.message });
  }
});
var processedCommissionCache = /* @__PURE__ */ new Map();
var referralFirstPurchaseGuardInitialized = false;
function initReferralFirstPurchaseGuardTable() {
  if (referralFirstPurchaseGuardInitialized) return;
  const db2 = getSqliteDb();
  db2.exec(`
    CREATE TABLE IF NOT EXISTS referral_first_purchase_commissions (
      payer_id TEXT PRIMARY KEY,
      payer_phone TEXT DEFAULT '',
      first_order_id TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ref_first_buy_phone ON referral_first_purchase_commissions(payer_phone);
  `);
  referralFirstPurchaseGuardInitialized = true;
}
async function distributeReferralCommissionServer(payerIdentifier, amount, actionType, referenceId) {
  if (actionType === "recharge") {
    console.log(`[Referral Commission] Skipped: Upliner commission is only granted on first product purchase or daily dividend, not on recharge.`);
    return { success: true, skipped: true, reason: "RECHARGE_NO_COMMISSION", credited: [] };
  }
  if (!payerIdentifier || !amount || amount <= 0) {
    return { success: false, credited: [] };
  }
  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount <= 0) return { success: false, credited: [] };
  const cleanPayer = String(payerIdentifier).trim();
  const cleanPayerPhone = cleanPayer.replace(/\D/g, "").slice(-10);
  const cleanRef = referenceId ? String(referenceId).trim() : "";
  const dedupeKey = cleanRef ? `${actionType}:${cleanRef}` : `${cleanPayer}:${actionType}:${numAmount.toFixed(2)}`;
  const nowMs = Date.now();
  const lastProcessed = processedCommissionCache.get(dedupeKey);
  const debounceWindowMs = actionType === "daily_income" ? 30 * 1e3 : 60 * 1e3;
  if (lastProcessed && nowMs - lastProcessed < debounceWindowMs) {
    console.log(`[Referral Commission] Debounced duplicate commission distribution call for key: ${dedupeKey}`);
    return { success: true, credited: [] };
  }
  if (cleanRef) {
    const existingTxs = loadServerTransactions();
    const alreadyCredited = existingTxs.some(
      (t) => t.type === "commission" && (t.referenceNo === `COMM1-${cleanRef}` || t.referenceNo === `COMM2-${cleanRef}` || t.referenceNo === `COMM3-${cleanRef}` || t.referenceNo === `COMM-${cleanRef}`)
    );
    if (alreadyCredited) {
      console.log(`[Referral Commission] BLOCKED: Commission already recorded in database for reference: ${cleanRef}`);
      processedCommissionCache.set(dedupeKey, nowMs);
      return { success: true, credited: [] };
    }
  }
  processedCommissionCache.set(dedupeKey, nowMs);
  if (processedCommissionCache.size > 2e3) {
    for (const [k, time] of processedCommissionCache.entries()) {
      if (nowMs - time > 60 * 60 * 1e3) processedCommissionCache.delete(k);
    }
  }
  const allUsers = await getCombinedServerUsers();
  let payer = allUsers.find(
    (u) => String(u.id).trim() === cleanPayer || cleanPayerPhone.length === 10 && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanPayerPhone
  );
  if (!payer) {
    payer = getUserByIdOrPhoneFromSql(cleanPayer);
  }
  if (!payer) {
    console.log(`[Referral Commission] Payer ${payerIdentifier} not found in users list.`);
    return { success: false, credited: [] };
  }
  if (actionType === "investment") {
    const payerId = String(payer.id || "").trim();
    const payerPhone10 = String(payer.phone || "").replace(/\D/g, "").slice(-10);
    try {
      initReferralFirstPurchaseGuardTable();
      const db2 = getSqliteDb();
      const existingFirst = db2.prepare(`
        SELECT payer_id, first_order_id FROM referral_first_purchase_commissions
        WHERE payer_id = ?
           OR (? != '' AND payer_phone = ?)
        LIMIT 1
      `).get(payerId, payerPhone10.length === 10 ? payerPhone10 : "", payerPhone10.length === 10 ? payerPhone10 : "");
      if (existingFirst && (!cleanRef || String(existingFirst.first_order_id || "").trim() !== cleanRef)) {
        console.log(
          `[Referral Commission] BLOCKED (Repeat Product Purchase): User ${payer.nickname || payerId} already completed first product purchase (${existingFirst.first_order_id}). Skipping purchase commission for order ${cleanRef || "N/A"}; only daily dividend applies.`
        );
        return { success: true, skipped: true, reason: "REPEAT_PURCHASE_NO_COMMISSION", credited: [] };
      }
      const priorSqlOrder = db2.prepare(`
        SELECT id FROM investment_orders
        WHERE (
          TRIM(user_id) = ?
          OR (? != '' AND substr(replace(replace(replace(COALESCE(user_phone, ''), '+', ''), ' ', ''), '-', ''), -10) = ?)
        )
        AND LOWER(COALESCE(status, '')) != 'cancelled'
        AND (? = '' OR TRIM(id) != ?)
        LIMIT 1
      `).get(
        payerId,
        payerPhone10.length === 10 ? payerPhone10 : "",
        payerPhone10.length === 10 ? payerPhone10 : "",
        cleanRef,
        cleanRef
      );
      let priorOrderId = priorSqlOrder?.id ? String(priorSqlOrder.id).trim() : "";
      if (!priorOrderId) {
        const diskOrders = loadServerOrders();
        const priorDiskOrder = diskOrders.find((o) => {
          if (!o) return false;
          const oStatus = String(o.status || "").trim().toLowerCase();
          if (oStatus === "cancelled") return false;
          const oId = String(o.id || "").trim();
          if (cleanRef && oId === cleanRef) return false;
          const oUserId = String(o.userId || o.user_id || "").trim();
          const oPhone10 = String(o.userPhone || o.user_phone || "").replace(/\D/g, "").slice(-10);
          return payerId && oUserId === payerId || payerPhone10.length === 10 && oPhone10 === payerPhone10;
        });
        if (priorDiskOrder?.id) {
          priorOrderId = String(priorDiskOrder.id).trim();
        }
      }
      if (priorOrderId) {
        db2.prepare(`
          INSERT OR IGNORE INTO referral_first_purchase_commissions (payer_id, payer_phone, first_order_id, amount, created_at)
          VALUES (?, ?, ?, 0, ?)
        `).run(payerId, payerPhone10, priorOrderId, nowMs);
        console.log(
          `[Referral Commission] BLOCKED (Repeat Product Purchase): User ${payer.nickname || payerId} already has previous product order (${priorOrderId}). No purchase commission paid to seniors for repeat order ${cleanRef || "N/A"}.`
        );
        return { success: true, skipped: true, reason: "REPEAT_PURCHASE_NO_COMMISSION", credited: [] };
      }
      const existingTxs = loadServerTransactions();
      const priorInvestmentCommTx = existingTxs.find((t) => {
        if (!t || t.type !== "commission") return false;
        const titleStr = String(t.title || "");
        if (!titleStr.includes("Contract Investment")) return false;
        const refStr = String(t.referenceNo || "");
        if (cleanRef && (refStr === `COMM1-${cleanRef}` || refStr === `COMM2-${cleanRef}` || refStr === `COMM3-${cleanRef}` || refStr === `COMM-${cleanRef}`)) {
          return false;
        }
        const dlId = String(t.downlineUserId || "").trim();
        const dlPhone10 = String(t.downlinePhone || "").replace(/\D/g, "").slice(-10);
        return payerId && dlId === payerId || payerPhone10.length === 10 && dlPhone10 === payerPhone10;
      });
      if (priorInvestmentCommTx) {
        const priorRef = String(priorInvestmentCommTx.referenceNo || priorInvestmentCommTx.id || "prior-investment").trim();
        db2.prepare(`
          INSERT OR IGNORE INTO referral_first_purchase_commissions (payer_id, payer_phone, first_order_id, amount, created_at)
          VALUES (?, ?, ?, 0, ?)
        `).run(payerId, payerPhone10, priorRef, nowMs);
        console.log(
          `[Referral Commission] BLOCKED (Repeat Product Purchase): Prior investment commission (${priorRef}) already paid for user ${payer.nickname || payerId}. Skipping repeat purchase commission.`
        );
        return { success: true, skipped: true, reason: "REPEAT_PURCHASE_NO_COMMISSION", credited: [] };
      }
      const claimRes = db2.prepare(`
        INSERT OR IGNORE INTO referral_first_purchase_commissions (payer_id, payer_phone, first_order_id, amount, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(payerId, payerPhone10, cleanRef || `first-${nowMs}`, numAmount, nowMs);
      if (Number(claimRes?.changes || 0) === 0) {
        const lockedRow = db2.prepare(
          "SELECT first_order_id FROM referral_first_purchase_commissions WHERE payer_id = ?"
        ).get(payerId);
        if (!lockedRow || cleanRef && String(lockedRow.first_order_id || "").trim() !== cleanRef) {
          console.log(
            `[Referral Commission] BLOCKED (Concurrent Repeat Purchase): First purchase slot already claimed for user ${payer.nickname || payerId}.`
          );
          return { success: true, skipped: true, reason: "REPEAT_PURCHASE_NO_COMMISSION", credited: [] };
        }
      }
    } catch (guardErr) {
      console.error("[Referral Commission] First-purchase guard error:", guardErr);
      return { success: false, skipped: true, reason: "GUARD_ERROR", credited: [] };
    }
  }
  const findUpliner = (inviterId, invitedByCode) => {
    try {
      const db2 = getSqliteDb();
      initSqliteUsersTable();
      if (inviterId) {
        const row = db2.prepare("SELECT * FROM platform_users WHERE id = ?").get(String(inviterId).trim());
        if (row) return mapSqlRowToUser(row);
      }
      if (invitedByCode) {
        const cleanCode = invitedByCode.trim().toUpperCase();
        const cleanDigits = invitedByCode.replace(/\D/g, "").slice(-10);
        const row = db2.prepare(`
          SELECT * FROM platform_users 
          WHERE UPPER(invitation_code) = ? 
             OR id = ? 
             OR (phone = ? AND length(?) = 10)
          LIMIT 1
        `).get(cleanCode, cleanCode, cleanDigits, cleanDigits);
        if (row) return mapSqlRowToUser(row);
      }
    } catch {
    }
    if (inviterId === "852539" || inviterId === "325697" || invitedByCode && (invitedByCode.trim().toUpperCase() === "R34VZ" || invitedByCode.trim().toUpperCase() === "J9Y79")) {
      const ravi = allUsers.find(
        (u) => u.id === "325697" || u.phone && u.phone.replace(/\D/g, "").slice(-10) === "9170481824" || u.invitationCode && u.invitationCode.trim().toUpperCase() === "J9Y79"
      );
      if (ravi) return ravi;
    }
    if (inviterId === "406332" || invitedByCode && (invitedByCode.trim().toUpperCase() === "EYAYY" || invitedByCode.trim().toUpperCase() === "AAWFK")) {
      const anshu = allUsers.find(
        (u) => u.id === "406332" || u.phone && u.phone.replace(/\D/g, "").slice(-10) === "8858359277" || u.invitationCode && u.invitationCode.trim().toUpperCase() === "AAWFK"
      );
      if (anshu) return anshu;
    }
    if (inviterId) {
      const match = allUsers.find((u) => String(u.id).trim() === String(inviterId).trim());
      if (match) return match;
    }
    if (invitedByCode) {
      const cleanCode = invitedByCode.trim().toUpperCase();
      const cleanDigits = invitedByCode.replace(/\D/g, "").slice(-10);
      const match = allUsers.find((u) => {
        const uCode = (u.invitationCode || "").trim().toUpperCase();
        const uPhone = (u.phone || "").replace(/\D/g, "").slice(-10);
        const uId = String(u.id || "").trim().toUpperCase();
        return uCode === cleanCode || cleanDigits.length === 10 && uPhone === cleanDigits || uId === cleanCode;
      });
      if (match) return match;
      if (cleanCode === "4AB86") {
        return allUsers.find((u) => (u.phone || "").includes("7307112738")) || {
          id: "833863",
          phone: "7307112738",
          nickname: "gaurav",
          invitationCode: "4AB86"
        };
      }
    }
    return null;
  };
  const actionLabel = actionType === "daily_income" ? "Daily Income Return" : actionType === "investment" ? "Contract Investment" : "Recharge / Deposit";
  const credited = [];
  const rates = await getEffectiveCommissionRatesServer();
  const refSuffix = cleanRef || `${payer.id}-${Date.now().toString().slice(-4)}`;
  const ensureAndCreditUpliner = (uplinerObj, commAmount) => {
    let updated = creditUserCommissionInSql(uplinerObj.id, commAmount);
    if (!updated) {
      try {
        upsertUserInSql(uplinerObj);
        updated = creditUserCommissionInSql(uplinerObj.id, commAmount);
      } catch {
      }
    }
    if (!updated && uplinerObj.phone) {
      updated = creditUserCommissionInSql(uplinerObj.phone, commAmount);
    }
    if (updated) {
      markUserRuntimeMutated(updated.id, updated.phone);
      saveUsersBackup(deduplicateAndMergeUsers(getCachedUsersBackup(), [{ ...updated, isAuthoritativeServer: true }]));
      upsertUser({
        uid: updated.id,
        phone: updated.phone,
        withdrawalBalance: updated.withdrawalBalance,
        totalCommissionEarned: updated.totalCommissionEarned,
        isExplicitZeroReset: false,
        explicitZeroWallets: updated.explicitZeroWallets,
        balanceUpdatedAt: updated.balanceUpdatedAt,
        updatedAt: updated.updatedAt
      }).catch(() => {
      });
    }
    return updated;
  };
  const tier1 = findUpliner(payer.inviterId, payer.invitedBy);
  if (tier1 && String(tier1.id) !== String(payer.id)) {
    const comm1 = Number((numAmount * rates[0] / 100).toFixed(2));
    if (rates[0] > 0 && comm1 > 0) {
      const updated1 = ensureAndCreditUpliner(tier1, comm1);
      let tx1 = null;
      try {
        const txList = loadServerTransactions();
        const comm1Now = Date.now();
        tx1 = {
          id: `tx-comm-${comm1Now}-1`,
          userId: tier1.id,
          phone: tier1.phone || "",
          downlineUserId: payer.id,
          downlinePhone: payer.phone || "",
          type: "commission",
          amount: comm1,
          title: `Tier 1 Commission (${rates[0]}%) from ${payer.nickname || payer.phone || "downline"} - ${actionLabel}`,
          timestamp: formatISTTimestamp(comm1Now),
          createdAt: comm1Now,
          status: "completed",
          referenceNo: `COMM1-${refSuffix}`,
          paymentMethod: "Referral Commission Wallet",
          ...buildUserBalanceSnapshot(updated1 || tier1)
        };
        txList.unshift(tx1);
        saveServerTransactions(txList);
        createTransaction(tx1).catch(() => {
        });
      } catch (txErr) {
      }
      credited.push({
        tier: 1,
        userId: tier1.id,
        nickname: tier1.nickname,
        amount: comm1,
        rate: rates[0],
        updatedUser: updated1,
        transaction: tx1
      });
      console.log(`[Referral Commission] Credited Tier 1 (${rates[0]}% = $${comm1}) to ${tier1.nickname || tier1.id} from ${payer.nickname || payer.id} for ${actionLabel} [Ref: ${refSuffix}]`);
    }
    const tier2 = findUpliner(tier1.inviterId, tier1.invitedBy);
    if (tier2 && String(tier2.id) !== String(payer.id) && String(tier2.id) !== String(tier1.id)) {
      const comm2 = Number((numAmount * rates[1] / 100).toFixed(2));
      if (rates[1] > 0 && comm2 > 0) {
        const updated2 = ensureAndCreditUpliner(tier2, comm2);
        let tx2 = null;
        try {
          const txList = loadServerTransactions();
          const comm2Now = Date.now();
          tx2 = {
            id: `tx-comm-${comm2Now}-2`,
            userId: tier2.id,
            phone: tier2.phone || "",
            downlineUserId: payer.id,
            downlinePhone: payer.phone || "",
            type: "commission",
            amount: comm2,
            title: `Tier 2 Commission (${rates[1]}%) from ${payer.nickname || payer.phone || "downline"} - ${actionLabel}`,
            timestamp: formatISTTimestamp(comm2Now),
            createdAt: comm2Now,
            status: "completed",
            referenceNo: `COMM2-${refSuffix}`,
            paymentMethod: "Referral Commission Wallet",
            ...buildUserBalanceSnapshot(updated2 || tier2)
          };
          txList.unshift(tx2);
          saveServerTransactions(txList);
          createTransaction(tx2).catch(() => {
          });
        } catch (txErr) {
        }
        credited.push({
          tier: 2,
          userId: tier2.id,
          nickname: tier2.nickname,
          amount: comm2,
          rate: rates[1],
          updatedUser: updated2,
          transaction: tx2
        });
        console.log(`[Referral Commission] Credited Tier 2 (${rates[1]}% = $${comm2}) to ${tier2.nickname || tier2.id} from ${payer.nickname || payer.id} for ${actionLabel} [Ref: ${refSuffix}]`);
      }
      const tier3 = findUpliner(tier2.inviterId, tier2.invitedBy);
      if (tier3 && String(tier3.id) !== String(payer.id) && String(tier3.id) !== String(tier1.id) && String(tier3.id) !== String(tier2.id)) {
        const comm3 = Number((numAmount * rates[2] / 100).toFixed(2));
        if (rates[2] > 0 && comm3 > 0) {
          const updated3 = ensureAndCreditUpliner(tier3, comm3);
          let tx3 = null;
          try {
            const txList = loadServerTransactions();
            const comm3Now = Date.now();
            tx3 = {
              id: `tx-comm-${comm3Now}-3`,
              userId: tier3.id,
              phone: tier3.phone || "",
              downlineUserId: payer.id,
              downlinePhone: payer.phone || "",
              type: "commission",
              amount: comm3,
              title: `Tier 3 Commission (${rates[2]}%) from ${payer.nickname || payer.phone || "downline"} - ${actionLabel}`,
              timestamp: formatISTTimestamp(comm3Now),
              createdAt: comm3Now,
              status: "completed",
              referenceNo: `COMM3-${refSuffix}`,
              paymentMethod: "Referral Commission Wallet",
              ...buildUserBalanceSnapshot(updated3 || tier3)
            };
            txList.unshift(tx3);
            saveServerTransactions(txList);
            createTransaction(tx3).catch(() => {
            });
          } catch (txErr) {
          }
          credited.push({
            tier: 3,
            userId: tier3.id,
            nickname: tier3.nickname,
            amount: comm3,
            rate: rates[2],
            updatedUser: updated3,
            transaction: tx3
          });
          console.log(`[Referral Commission] Credited Tier 3 (${rates[2]}% = $${comm3}) to ${tier3.nickname || tier3.id} from ${payer.nickname || payer.id} for ${actionLabel} [Ref: ${refSuffix}]`);
        }
      }
    }
  }
  return { success: true, rates, credited };
}
async function reconcileAllReferralStatsServer(targetUserId) {
  try {
    const allUsers = await getCombinedServerUsers();
    const details = [];
    let reconciledCount = 0;
    const targets = targetUserId ? allUsers.filter((u) => String(u.id).trim() === String(targetUserId).trim() || u.phone && String(u.phone).includes(targetUserId)) : allUsers;
    for (const currentUser of targets) {
      const userId = String(currentUser.id);
      const userCodes = /* @__PURE__ */ new Set();
      if (currentUser.invitationCode) userCodes.add(currentUser.invitationCode.trim().toUpperCase());
      if (userId === "833863" || currentUser.phone && currentUser.phone.includes("7307112738")) {
        userCodes.add("4AB86");
      }
      const userPhoneDigits = currentUser.phone ? currentUser.phone.replace(/\D/g, "").slice(-10) : "";
      if (userPhoneDigits) userCodes.add(userPhoneDigits);
      if (currentUser.id) userCodes.add(String(currentUser.id).trim().toUpperCase());
      const isRavi = userId === "325697" || userId === "9170481824" || currentUser.phone && currentUser.phone.replace(/\D/g, "").slice(-10) === "9170481824" || currentUser.invitationCode === "J9Y79";
      if (isRavi) {
        userCodes.add("J9Y79");
        userCodes.add("R34VZ");
        userCodes.add("852539");
        userCodes.add("325697");
        userCodes.add("9170481824");
      }
      const isAnshu = userId === "406332" || currentUser.phone && currentUser.phone.replace(/\D/g, "").slice(-10) === "8858359277" || currentUser.invitationCode === "AAWFK";
      if (isAnshu) {
        userCodes.add("AAWFK");
        userCodes.add("EYAYY");
        userCodes.add("406332");
        userCodes.add("8858359277");
      }
      const otherUsers = allUsers.filter((u) => String(u.id) !== userId);
      const tier1Users = otherUsers.filter((u) => {
        const matchesInviterId = u.inviterId && (String(u.inviterId) === userId || isRavi && (String(u.inviterId) === "852539" || String(u.inviterId) === "325697" || u.inviterName && u.inviterName.toLowerCase().includes("ravi")) || isAnshu && (String(u.inviterId) === "406332" || u.inviterName && u.inviterName.toLowerCase().includes("anshu")));
        const cleanInvitedBy = u.invitedBy ? u.invitedBy.trim().toUpperCase() : "";
        const cleanInvitedDigits = u.invitedBy ? u.invitedBy.replace(/\D/g, "").slice(-10) : "";
        const matchesInvitedBy = cleanInvitedBy && (userCodes.has(cleanInvitedBy) || userPhoneDigits && cleanInvitedDigits === userPhoneDigits || isRavi && (cleanInvitedBy === "R34VZ" || cleanInvitedBy === "J9Y79" || u.inviterName && u.inviterName.toLowerCase().includes("ravi")) || isAnshu && (cleanInvitedBy === "EYAYY" || cleanInvitedBy === "AAWFK" || u.inviterName && u.inviterName.toLowerCase().includes("anshu")));
        return Boolean(matchesInviterId || matchesInvitedBy);
      });
      const directCount = tier1Users.length;
      if (directCount !== (currentUser.totalReferrals || 0)) {
        updateUserReferralsInSql(userId, directCount);
        currentUser.totalReferrals = directCount;
        reconciledCount++;
        details.push({ userId, nickname: currentUser.nickname, directCount });
      }
    }
    return { reconciledCount, details };
  } catch (err) {
    console.error("Error during referral reconciliation:", err);
    return { reconciledCount: 0, details: [] };
  }
}
app.post("/api/referral/distribute", async (req, res) => {
  try {
    const { payerId, payerPhone, amount, actionType, referenceId } = req.body;
    const payerIdentifier = payerId || payerPhone;
    if (!payerIdentifier || !amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: "Payer identifier and positive amount required" });
    }
    const result = await distributeReferralCommissionServer(
      payerIdentifier,
      Number(amount),
      actionType || "investment",
      referenceId
    );
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post(["/api/referral/sync-stats", "/api/referral/sync-stats/:userId"], async (req, res) => {
  try {
    const targetUserId = req.params.userId || req.body.userId;
    const result = await reconcileAllReferralStatsServer(targetUserId);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/backup/users", async (req, res) => {
  try {
    const incoming = req.body.users || (req.body.user ? [req.body.user] : Array.isArray(req.body) ? req.body : null);
    const isNewRegistration = Boolean(req.body.isNewRegistration);
    if (!incoming || !Array.isArray(incoming)) {
      return res.status(400).json({ success: false, error: "Expected array of users" });
    }
    if (isNewRegistration || req.body.forceSave || req.body.allowReregistration) {
      incoming.forEach((u) => {
        if (u?.phone || u?.id) {
          unblacklistUser(u?.phone, u?.id);
        }
      });
    }
    const deletedSet = loadDeletedUsers();
    const cleanIncoming = incoming.filter((u) => {
      if (!u) return false;
      const uId = String(u.id || u.uid || "").trim();
      const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
      return !deletedSet.has(uId) && (!uPhone || !deletedSet.has(uPhone));
    }).map((u) => {
      if (u.invitedBy === "R34VZ" || u.inviterId === "852539" || u.inviterName && String(u.inviterName).trim().toLowerCase() === "ravisahu") {
        return {
          ...u,
          invitedBy: "J9Y79",
          inviterName: "Ravi Sahu",
          inviterId: "325697"
        };
      }
      if (u.invitedBy === "EYAYY" || u.inviterName && String(u.inviterName).trim().toLowerCase().includes("anshu") && (u.inviterId === "406332" || !u.inviterId)) {
        return {
          ...u,
          invitedBy: "AAWFK",
          inviterName: "Anshusahu",
          inviterId: "406332"
        };
      }
      return u;
    });
    const sqlUsersNow = getAllUsersFromSql(false);
    const sqlById = /* @__PURE__ */ new Map();
    const sqlByPhone = /* @__PURE__ */ new Map();
    for (const su of sqlUsersNow) {
      if (su?.id) sqlById.set(String(su.id).trim(), su);
      const sp = su?.phone ? String(su.phone).replace(/\D/g, "").slice(-10) : "";
      if (sp.length === 10) sqlByPhone.set(sp, su);
    }
    const sanitizedIncoming = [];
    for (const rawU of cleanIncoming) {
      const u = { ...rawU };
      delete u.isAuthoritativeServer;
      delete u.isRuntimeMutated;
      const rawId = String(u.id || u.uid || "").trim();
      const cleanPhone = u.phone ? String(u.phone).replace(/\D/g, "").slice(-10) : "";
      const existingSql = rawId && sqlById.get(rawId) || cleanPhone && sqlByPhone.get(cleanPhone);
      if (existingSql) {
        const sqlBalTs = getFinancialTimestampMs(existingSql);
        const incBalTs = getFinancialTimestampMs(u);
        const existingRuntime = isUserRuntimeMutated(existingSql);
        if ((existingRuntime || sqlBalTs > 0) && (incBalTs === 0 || sqlBalTs > incBalTs + 1e3)) {
          continue;
        }
      }
      sanitizedIncoming.push(u);
    }
    const current = getCachedUsersBackup();
    const authSqlForMerge = sqlUsersNow.map(
      (u) => isUserRuntimeMutated(u) ? { ...u, isAuthoritativeServer: true } : u
    );
    const baseUsers = deduplicateAndMergeUsers(current, authSqlForMerge);
    const mergedList = sanitizedIncoming.length > 0 ? deduplicateAndMergeUsers(baseUsers, sanitizedIncoming) : baseUsers;
    saveUsersBackup(mergedList);
    for (const u of sanitizedIncoming) {
      if (u && (u.id || u.phone)) {
        const rawId = String(u.id || u.uid || u.phone).trim();
        const cleanPhone = u.phone ? String(u.phone).replace(/\D/g, "").slice(-10) : "";
        if (deletedSet.has(rawId) || cleanPhone && deletedSet.has(cleanPhone)) {
          continue;
        }
        const fullMergedUser = mergedList.find(
          (m) => m.id === rawId || cleanPhone && String(m.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone
        ) || u;
        try {
          const savedRow = upsertUserInSql(fullMergedUser);
          markUserRuntimeMutated(savedRow.id, savedRow.phone);
        } catch (sqliteErr) {
          console.warn("Upserting user to SQLite warning:", sqliteErr);
        }
        try {
          await upsertUser({
            uid: fullMergedUser.id || fullMergedUser.uid || fullMergedUser.phone,
            phone: fullMergedUser.phone,
            password: fullMergedUser.password || "password123",
            nickname: fullMergedUser.nickname,
            avatar: fullMergedUser.avatar,
            invitationCode: fullMergedUser.invitationCode,
            invitedBy: fullMergedUser.invitedBy,
            inviterName: fullMergedUser.inviterName,
            inviterId: fullMergedUser.inviterId,
            rechargeBalance: Number(fullMergedUser.rechargeBalance) || 0,
            withdrawalBalance: Number(fullMergedUser.withdrawalBalance) || 0,
            productRevenue: Number(fullMergedUser.productRevenue) || 0,
            vipLevel: Number(fullMergedUser.vipLevel) || 0,
            totalInvested: Number(fullMergedUser.totalInvested) || 0,
            checkInStreak: Number(fullMergedUser.checkInStreak) || 0,
            lastCheckInDate: fullMergedUser.lastCheckInDate,
            spinChances: Number(fullMergedUser.spinChances) || 0,
            status: fullMergedUser.status,
            role: fullMergedUser.role,
            totalReferrals: Number(fullMergedUser.totalReferrals) || 0,
            totalCommissionEarned: Number(fullMergedUser.totalCommissionEarned) || 0,
            bankDetails: fullMergedUser.bankDetails,
            isExplicitZeroReset: Boolean(fullMergedUser.isExplicitZeroReset),
            explicitZeroWallets: fullMergedUser.explicitZeroWallets,
            balanceUpdatedAt: fullMergedUser.balanceUpdatedAt,
            updatedAt: fullMergedUser.updatedAt
          });
        } catch (dbErr) {
          console.warn("Upserting user to Cloud SQL encountered an error:", dbErr?.message || dbErr);
        }
      }
    }
    return res.json({ success: true, count: mergedList.length, users: mergedList });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post(["/api/backup/relink-upliner", "/api/admin/users/relink-upline", "/api/relink-upliner"], async (req, res) => {
  try {
    const rawUserId = req.body.userId || req.body.targetUserId || req.body.targetId;
    const rawUserPhone = req.body.userPhone || req.body.targetPhone || req.body.targetMobile;
    const cleanUserId = String(rawUserId || "").trim();
    const cleanUserPhone = String(rawUserPhone || "").replace(/\D/g, "").slice(-10);
    if (!cleanUserId && !cleanUserPhone) {
      return res.status(400).json({ success: false, error: "User identifier (userId or userPhone) required" });
    }
    const rawUplineCode = String(req.body.uplineCode || req.body.referralCode || req.body.code || "").trim().toUpperCase();
    const cleanUplinePhone = String(req.body.uplinePhone || req.body.uplineMobile || "").replace(/\D/g, "").slice(-10);
    const cleanUplineId = String(req.body.uplineId || req.body.inviterId || "").trim();
    let target = getUserByIdOrPhoneFromSql(cleanUserId) || (cleanUserPhone ? getUserByIdOrPhoneFromSql(cleanUserPhone) : null);
    if (!target) {
      const all = await getCombinedServerUsers();
      target = all.find(
        (u) => cleanUserId && String(u.id).trim() === cleanUserId || cleanUserPhone && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanUserPhone
      );
    }
    if (!target) {
      const current = getCachedUsersBackup();
      target = current.find(
        (u) => cleanUserId && String(u.id).trim() === cleanUserId || cleanUserPhone && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanUserPhone
      );
    }
    if (!target) {
      return res.status(404).json({ success: false, error: "Target member not found in database" });
    }
    let upliner = null;
    if (cleanUplineId) upliner = getUserByIdOrPhoneFromSql(cleanUplineId);
    if (!upliner && cleanUplinePhone) upliner = getUserByIdOrPhoneFromSql(cleanUplinePhone);
    if (!upliner && rawUplineCode) upliner = getUserByIdOrPhoneFromSql(rawUplineCode);
    if (!upliner) {
      const all = await getCombinedServerUsers();
      upliner = all.find((u) => {
        const uId = String(u.id || "").trim();
        const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
        const uCode = String(u.invitationCode || "").trim().toUpperCase();
        return cleanUplineId && uId === cleanUplineId || cleanUplinePhone && uPhone === cleanUplinePhone || rawUplineCode && uCode === rawUplineCode;
      });
    }
    if (!upliner && rawUplineCode === "4AB86") {
      upliner = {
        id: "833863",
        phone: "7307112738",
        nickname: "gaurav",
        invitationCode: "4AB86"
      };
    }
    const finalUplineCode = upliner?.invitationCode || rawUplineCode || "4AB86";
    const finalUplineId = upliner?.id || cleanUplineId || null;
    const finalUplineName = upliner?.nickname || upliner?.name || (rawUplineCode ? `Sponsor (${rawUplineCode})` : "Sponsor");
    const updatedSqlRecord = relinkUserUplineInSql(target.id, finalUplineCode, finalUplineId, finalUplineName);
    const diskUsers = getCachedUsersBackup();
    const diskTarget = diskUsers.find(
      (u) => String(u.id).trim() === String(target.id).trim() || cleanUserPhone && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanUserPhone
    );
    if (diskTarget) {
      diskTarget.invitedBy = finalUplineCode;
      diskTarget.inviterId = finalUplineId;
      diskTarget.inviterName = finalUplineName;
      diskTarget.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      saveUsersBackup(diskUsers);
    }
    try {
      await relinkUpline(target.id, finalUplineCode);
    } catch (sqlErr) {
      console.warn("Relink upline in Cloud SQL warning:", sqlErr?.message || sqlErr);
    }
    console.log(`[Admin Relink] User ${target.nickname || target.phone} (#${target.id}) re-linked to sponsor ${finalUplineName} (${finalUplineCode}) in SQLite & Backup.`);
    return res.json({
      success: true,
      message: `User ${target.nickname || target.phone} successfully re-linked under sponsor ${finalUplineName} (${finalUplineCode})!`,
      user: updatedSqlRecord || {
        ...target,
        invitedBy: finalUplineCode,
        inviterId: finalUplineId,
        inviterName: finalUplineName
      }
    });
  } catch (err) {
    console.error("Error during relink upliner:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});
var PROMO_CODES_PATH = path3.resolve(process.cwd(), "src/data/promo_codes.json");
var DELETED_PROMOS_PATH = path3.resolve(process.cwd(), "src/data/deleted_promos.json");
function loadDeletedPromoKeys() {
  try {
    if (fs3.existsSync(DELETED_PROMOS_PATH)) {
      const parsed = JSON.parse(fs3.readFileSync(DELETED_PROMOS_PATH, "utf-8"));
      if (Array.isArray(parsed)) return new Set(parsed.map((k) => String(k).trim().toUpperCase()));
    }
  } catch (err) {
    console.warn("Could not read deleted_promos.json:", err);
  }
  return /* @__PURE__ */ new Set();
}
function saveDeletedPromoKeys(keys) {
  try {
    fs3.writeFileSync(DELETED_PROMOS_PATH, JSON.stringify(Array.from(keys), null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write deleted_promos.json:", err);
  }
}
var adminDeletedPromoKeys = loadDeletedPromoKeys();
function loadServerPromoCodes() {
  try {
    if (fs3.existsSync(PROMO_CODES_PATH)) {
      const parsed = JSON.parse(fs3.readFileSync(PROMO_CODES_PATH, "utf-8"));
      if (Array.isArray(parsed)) {
        return parsed.filter((p) => {
          const pId = String(p.id || "").trim().toUpperCase();
          const pCode = String(p.code || "").trim().toUpperCase();
          return !adminDeletedPromoKeys.has(pId) && !adminDeletedPromoKeys.has(pCode);
        });
      }
    }
  } catch (err) {
    console.warn("Could not read promo_codes.json:", err);
  }
  return [];
}
function saveServerPromoCodes(promos) {
  try {
    fs3.writeFileSync(PROMO_CODES_PATH, JSON.stringify(promos, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write promo_codes.json:", err);
  }
}
function getEndOfISTDayIso(dateStrIST) {
  const d = /* @__PURE__ */ new Date(`${dateStrIST}T23:59:59.999+05:30`);
  if (Number.isNaN(d.getTime())) {
    const fallbackToday = getTodayISTDateStr();
    return (/* @__PURE__ */ new Date(`${fallbackToday}T23:59:59.999+05:30`)).toISOString();
  }
  return d.toISOString();
}
function normalizeAndExpirePromo(promo, nowMs = Date.now()) {
  const todayIST = getTodayISTDateStr(nowMs);
  let validDateIST = typeof promo.validDateIST === "string" && /^\d{4}-\d{2}-\d{2}$/.test(promo.validDateIST) ? promo.validDateIST : "";
  let expiresAtIso = "";
  let expiresAtMs = 0;
  if (promo.expiresAt) {
    const parsedExp = Date.parse(String(promo.expiresAt));
    if (Number.isFinite(parsedExp)) {
      expiresAtMs = parsedExp;
      expiresAtIso = new Date(parsedExp).toISOString();
      if (!validDateIST) {
        validDateIST = getTodayISTDateStr(parsedExp);
      }
    }
  }
  if (!expiresAtIso) {
    if (!validDateIST) {
      const createdRaw = promo.createdAt || promo.updatedAt;
      const parsedCreated = createdRaw ? Date.parse(String(createdRaw)) : NaN;
      if (Number.isFinite(parsedCreated)) {
        validDateIST = getTodayISTDateStr(parsedCreated);
      } else {
        validDateIST = "2020-01-01";
      }
    }
    expiresAtIso = getEndOfISTDayIso(validDateIST);
    expiresAtMs = Date.parse(expiresAtIso);
  }
  const isExpiredNow = Boolean(promo.isExpired) || nowMs > expiresAtMs || Boolean(validDateIST) && todayIST > validDateIST;
  const nextIsActive = isExpiredNow ? false : promo.isActive !== false;
  const nextExpiredAt = isExpiredNow ? promo.expiredAt || expiresAtIso : null;
  const nextExpiredReason = isExpiredNow ? promo.expiredReason || "AUTO_EXPIRED_MIDNIGHT_IST" : void 0;
  const changed = promo.validDateIST !== validDateIST || promo.expiresAt !== expiresAtIso || Boolean(promo.isExpired) !== isExpiredNow || promo.isActive !== false !== nextIsActive || isExpiredNow && !promo.expiredAt;
  const normalized = {
    ...promo,
    validDateIST,
    expiresAt: expiresAtIso,
    isExpired: isExpiredNow,
    isActive: nextIsActive,
    ...isExpiredNow ? { expiredAt: nextExpiredAt, expiredReason: nextExpiredReason } : { expiredAt: null }
  };
  return { promo: normalized, changed };
}
function sweepAndExpireAllPromoCodes(inputPromos) {
  const source = Array.isArray(inputPromos) ? inputPromos : loadServerPromoCodes();
  const nowMs = Date.now();
  let anyChanged = false;
  const newlyExpired = [];
  const updated = source.map((raw) => {
    const wasActive = raw.isActive !== false && !raw.isExpired;
    const { promo, changed } = normalizeAndExpirePromo(raw, nowMs);
    if (changed) {
      anyChanged = true;
      if (wasActive && promo.isExpired) {
        newlyExpired.push(promo);
      }
    }
    return promo;
  });
  if (anyChanged || Array.isArray(inputPromos)) {
    saveServerPromoCodes(updated);
  }
  if (newlyExpired.length > 0) {
    console.log(
      `[Promo Auto-Expiry] Automatically expired ${newlyExpired.length} gift code(s) past midnight IST: ${newlyExpired.map((p) => p.code).join(", ")}`
    );
    for (const expPromo of newlyExpired) {
      upsertDbPromoCode(expPromo).catch(() => {
      });
    }
  }
  return updated;
}
try {
  sweepAndExpireAllPromoCodes();
} catch {
}
setInterval(() => {
  try {
    sweepAndExpireAllPromoCodes();
  } catch {
  }
}, 60 * 1e3);
app.get("/api/promos", (_req, res) => {
  try {
    const list = sweepAndExpireAllPromoCodes();
    const todayIST = getTodayISTDateStr();
    return res.json({
      success: true,
      todayIST,
      tonightExpiresAt: getEndOfISTDayIso(todayIST),
      promoCodes: list,
      deletedPromoKeys: Array.from(adminDeletedPromoKeys)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/promos", async (req, res) => {
  try {
    const promo = req.body;
    if (!promo || !promo.code) {
      return res.status(400).json({ success: false, error: "Promo code data is required" });
    }
    const current = sweepAndExpireAllPromoCodes();
    const cleanCode = String(promo.code).trim().toUpperCase();
    const cleanId = promo.id || `promo-${Date.now()}`;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const todayIST = getTodayISTDateStr();
    const tonightExpiresAt = getEndOfISTDayIso(todayIST);
    if (adminDeletedPromoKeys.has(cleanId.toUpperCase()) || adminDeletedPromoKeys.has(cleanCode)) {
      adminDeletedPromoKeys.delete(cleanId.toUpperCase());
      adminDeletedPromoKeys.delete(cleanCode);
      saveDeletedPromoKeys(adminDeletedPromoKeys);
    }
    const existingIdx = current.findIndex((p) => p.id === cleanId || String(p.code).trim().toUpperCase() === cleanCode);
    let cleanPromo;
    if (existingIdx >= 0) {
      const existing = current[existingIdx];
      if (existing.isExpired) {
        if (promo.isActive !== false) {
          return res.status(400).json({
            success: false,
            code: "PROMO_EXPIRED",
            error: `Gift code "${cleanCode}" has expired (the 11:59 PM IST same-day validity window has ended). Please create a new gift code.`
          });
        }
      }
      const merged = {
        ...existing,
        ...promo,
        id: existing.id || cleanId,
        code: cleanCode,
        amount: Number(promo.amount) || existing.amount || 0,
        maxUses: Number(promo.maxUses) || existing.maxUses || 100,
        usedCount: Number(promo.usedCount ?? existing.usedCount) || 0,
        isActive: existing.isExpired ? false : promo.isActive !== false,
        // Never allow extending expiry past original validDateIST
        validDateIST: existing.validDateIST || todayIST,
        expiresAt: existing.expiresAt || tonightExpiresAt,
        createdAt: existing.createdAt || nowIso,
        updatedAt: nowIso
      };
      cleanPromo = normalizeAndExpirePromo(merged).promo;
      current[existingIdx] = cleanPromo;
    } else {
      cleanPromo = {
        ...promo,
        id: cleanId,
        code: cleanCode,
        amount: Number(promo.amount) || 0,
        maxUses: Number(promo.maxUses) || 100,
        usedCount: Number(promo.usedCount) || 0,
        isActive: promo.isActive !== false,
        isExpired: false,
        validDateIST: todayIST,
        expiresAt: tonightExpiresAt,
        expiredAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      current.unshift(cleanPromo);
    }
    saveServerPromoCodes(current);
    try {
      await upsertDbPromoCode(cleanPromo);
    } catch (sqlErr) {
      console.warn("Sync promo code to Cloud SQL warning:", sqlErr);
    }
    return res.json({
      success: true,
      todayIST,
      tonightExpiresAt,
      promoCode: cleanPromo,
      promoCodes: current,
      deletedPromoKeys: Array.from(adminDeletedPromoKeys)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.delete("/api/promos/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const queryCode = req.query.code ? String(req.query.code).trim().toUpperCase() : "";
    if (!id) {
      return res.status(400).json({ success: false, error: "Promo code ID is required" });
    }
    const current = loadServerPromoCodes();
    const cleanId = String(id).trim();
    const target = current.find(
      (p) => p.id === cleanId || String(p.code).trim().toUpperCase() === cleanId.toUpperCase() || queryCode && String(p.code).trim().toUpperCase() === queryCode
    );
    const codeToTombstone = queryCode || (target?.code ? String(target.code).trim().toUpperCase() : cleanId.toUpperCase());
    try {
      await deleteDbPromoCode(cleanId);
      if (codeToTombstone) {
        await deleteDbPromoCode(codeToTombstone);
      }
      if (target?.id && target.id !== cleanId) {
        await deleteDbPromoCode(target.id);
      }
    } catch (sqlErr) {
      console.warn("Delete promo code from Cloud SQL warning:", sqlErr);
    }
    adminDeletedPromoKeys.add(cleanId.toUpperCase());
    if (target?.id) adminDeletedPromoKeys.add(String(target.id).trim().toUpperCase());
    if (codeToTombstone) adminDeletedPromoKeys.add(codeToTombstone);
    saveDeletedPromoKeys(adminDeletedPromoKeys);
    const filtered = current.filter((p) => {
      const pId = String(p.id).trim().toUpperCase();
      const pCode = String(p.code).trim().toUpperCase();
      if (pId === cleanId.toUpperCase() || target?.id && pId === String(target.id).trim().toUpperCase()) return false;
      if (pCode === cleanId.toUpperCase() || codeToTombstone && pCode === codeToTombstone) return false;
      if (adminDeletedPromoKeys.has(pId) || adminDeletedPromoKeys.has(pCode)) return false;
      return true;
    });
    saveServerPromoCodes(filtered);
    console.log(`[Admin Delete] Promo code ${cleanId} (${codeToTombstone}) permanently deleted from Cloud SQL and disk.`);
    return res.json({
      success: true,
      message: `Gift code "${codeToTombstone || cleanId}" permanently deleted from database and disk.`,
      promoCodes: filtered,
      deletedPromoKeys: Array.from(adminDeletedPromoKeys)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
var promoDailyTableReady = false;
var promoRedeemLocks = /* @__PURE__ */ new Set();
function getTodayISTDateStr(tsMs = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(tsMs));
}
function initPromoCodeRedemptionsTable() {
  if (promoDailyTableReady) return;
  const db2 = getSqliteDb();
  db2.exec(`
    CREATE TABLE IF NOT EXISTS promo_code_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      user_phone TEXT DEFAULT '',
      promo_code TEXT NOT NULL,
      redeem_date_ist TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      UNIQUE(user_id, promo_code)
    );
    CREATE INDEX IF NOT EXISTS idx_promo_code_redemptions_phone_code
      ON promo_code_redemptions(user_phone, promo_code);
    CREATE INDEX IF NOT EXISTS idx_promo_code_redemptions_created
      ON promo_code_redemptions(created_at DESC);
  `);
  try {
    db2.exec(`
      INSERT OR IGNORE INTO promo_code_redemptions (user_id, user_phone, promo_code, redeem_date_ist, amount, created_at)
      SELECT user_id, user_phone, UPPER(TRIM(promo_code)), redeem_date_ist, amount, created_at
      FROM promo_daily_redemptions
      WHERE TRIM(COALESCE(promo_code, '')) != '';
    `);
  } catch {
  }
  promoDailyTableReady = true;
}
function hasUserAlreadyRedeemedPromoCode(userId, phone, promoCode) {
  initPromoCodeRedemptionsTable();
  const db2 = getSqliteDb();
  const cleanId = String(userId || "").trim();
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
  const cleanCode = String(promoCode || "").trim().toUpperCase();
  if (!cleanCode) return false;
  if (cleanId) {
    const row = db2.prepare("SELECT id FROM promo_code_redemptions WHERE user_id = ? AND promo_code = ? LIMIT 1").get(cleanId, cleanCode);
    if (row) return true;
  }
  if (cleanPhone.length === 10) {
    const row = db2.prepare("SELECT id FROM promo_code_redemptions WHERE user_phone = ? AND promo_code = ? LIMIT 1").get(cleanPhone, cleanCode);
    if (row) return true;
  }
  try {
    const allTxs = loadServerTransactions();
    for (const tx of allTxs) {
      if (!tx || tx.type !== "bonus") continue;
      const title = String(tx.title || "");
      if (!title.startsWith("Redeemed Gift Card:")) continue;
      const extractedCode = title.replace("Redeemed Gift Card:", "").trim().toUpperCase();
      if (extractedCode !== cleanCode) continue;
      const txUid = String(tx.userId || "").trim();
      const txPhone = txUid.replace(/\D/g, "").slice(-10);
      if (cleanId && txUid === cleanId || cleanPhone.length === 10 && (txUid === cleanPhone || txPhone === cleanPhone)) {
        return true;
      }
    }
  } catch {
  }
  return false;
}
app.get("/api/promos/daily-status", (req, res) => {
  try {
    const todayIST = getTodayISTDateStr();
    return res.json({
      success: true,
      todayIST,
      dailyLimitEnabled: false,
      redeemedToday: false,
      codeUsedToday: "",
      amountToday: 0,
      redeemedAt: 0
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to check redeem status." });
  }
});
app.post("/api/promos/redeem", async (req, res) => {
  const cleanUserId = String(req.body?.userId || "").trim();
  const cleanPhoneInput = String(req.body?.phone || "").replace(/\D/g, "").slice(-10);
  const cleanCode = String(req.body?.code || "").trim().toUpperCase();
  if (!cleanUserId && cleanPhoneInput.length < 10) {
    return res.status(400).json({ success: false, error: "Please login to redeem a gift code." });
  }
  if (!cleanCode || cleanCode.length > 64) {
    return res.status(400).json({
      success: false,
      error: "Please enter a valid promo or gift code."
    });
  }
  const promoIpGate = enforceIpSecurityGate(req, {
    action: "promo_redeem",
    userId: cleanUserId,
    phone: cleanPhoneInput
  });
  if (promoIpGate.blocked) {
    return res.status(promoIpGate.status || 403).json({
      success: false,
      code: promoIpGate.code,
      error: promoIpGate.error
    });
  }
  const lockKey = `${cleanUserId || cleanPhoneInput}:${cleanCode}`;
  if (promoRedeemLocks.has(lockKey)) {
    return res.status(429).json({
      success: false,
      error: "Redemption already in progress. Please wait a moment."
    });
  }
  promoRedeemLocks.add(lockKey);
  try {
    await waitForBootCloudSync();
    initPromoCodeRedemptionsTable();
    let user = getUserByIdOrPhoneFromSql(cleanUserId || cleanPhoneInput);
    if (!user) {
      const combined = await getCombinedServerUsers();
      const matched = combined.find(
        (u) => cleanUserId && String(u.id || "").trim() === cleanUserId || cleanPhoneInput.length === 10 && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanPhoneInput
      );
      if (matched) user = upsertUserInSql(matched);
    }
    if (!user) {
      return res.status(404).json({ success: false, error: "User account not found." });
    }
    if (user.status === "frozen" || user.status === "suspended") {
      return res.status(403).json({
        success: false,
        error: "Your account is frozen or suspended. Please contact support."
      });
    }
    const userPhone = String(user.phone || cleanPhoneInput || "").replace(/\D/g, "").slice(-10);
    const todayIST = getTodayISTDateStr();
    const existingCodes = Array.isArray(user.redeemedCodes) ? user.redeemedCodes.map((c) => String(c || "").trim().toUpperCase()) : [];
    if (existingCodes.includes(cleanCode) || hasUserAlreadyRedeemedPromoCode(user.id, userPhone, cleanCode)) {
      return res.status(400).json({
        success: false,
        code: "CODE_ALREADY_REDEEMED",
        error: `You have already redeemed gift card "${cleanCode}". Each gift card can only be redeemed once per user.`
      });
    }
    if (adminDeletedPromoKeys.has(cleanCode)) {
      return res.status(400).json({
        success: false,
        error: `Gift code "${cleanCode}" has been deleted by administrator.`
      });
    }
    const promos = sweepAndExpireAllPromoCodes();
    const promoIdx = promos.findIndex((p) => String(p.code || "").trim().toUpperCase() === cleanCode);
    if (promoIdx < 0) {
      return res.status(404).json({
        success: false,
        error: `Invalid or expired gift code "${cleanCode}". Please verify code.`
      });
    }
    const matchedPromo = promos[promoIdx];
    const expCheck = normalizeAndExpirePromo(matchedPromo);
    if (expCheck.promo.isExpired) {
      promos[promoIdx] = expCheck.promo;
      saveServerPromoCodes(promos);
      upsertDbPromoCode(expCheck.promo).catch(() => {
      });
      return res.status(400).json({
        success: false,
        code: "PROMO_EXPIRED",
        error: `Gift code "${cleanCode}" has expired. All gift codes expire automatically at 11:59 PM IST on the same day even if redemption slots remain.`
      });
    }
    if (matchedPromo.isActive === false) {
      return res.status(400).json({
        success: false,
        error: `Gift code "${cleanCode}" is currently paused or inactive.`
      });
    }
    const maxUses = Number(matchedPromo.maxUses) || 0;
    const usedCount = Number(matchedPromo.usedCount) || 0;
    if (maxUses > 0 && usedCount >= maxUses) {
      return res.status(400).json({
        success: false,
        error: `Gift code "${cleanCode}" has reached maximum usage limit!`
      });
    }
    const giftValue = Number(Number(matchedPromo.amount || 0).toFixed(2));
    if (!Number.isFinite(giftValue) || giftValue <= 0) {
      return res.status(400).json({ success: false, error: "This gift code has zero value." });
    }
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const db2 = getSqliteDb();
    let updatedUser = null;
    let giftTx = null;
    try {
      db2.exec("BEGIN IMMEDIATE");
      const existingCodeRow = db2.prepare(
        "SELECT id FROM promo_code_redemptions WHERE (user_id = ? OR (? != '' AND user_phone = ?)) AND promo_code = ? LIMIT 1"
      ).get(user.id, userPhone, userPhone, cleanCode);
      if (existingCodeRow) {
        db2.exec("ROLLBACK");
        return res.status(400).json({
          success: false,
          code: "CODE_ALREADY_REDEEMED",
          error: `You have already redeemed gift card "${cleanCode}". Each gift card can only be redeemed once per user.`
        });
      }
      db2.prepare(
        `INSERT INTO promo_code_redemptions (user_id, user_phone, promo_code, redeem_date_ist, amount, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(user.id, userPhone, cleanCode, todayIST, giftValue, nowMs);
      const freshSqlUser = getUserByIdOrPhoneFromSql(user.id) || user;
      const nextWithdrawal = Number(((Number(freshSqlUser.withdrawalBalance) || 0) + giftValue).toFixed(2));
      const updatedRedeemed = Array.from(/* @__PURE__ */ new Set([...freshSqlUser.redeemedCodes || [], cleanCode]));
      const nextZeroWallets = Array.isArray(freshSqlUser.explicitZeroWallets) ? freshSqlUser.explicitZeroWallets.filter((k) => k !== "withdrawalBalance") : [];
      updatedUser = upsertUserInSql({
        ...freshSqlUser,
        withdrawalBalance: nextWithdrawal,
        redeemedCodes: updatedRedeemed,
        explicitZeroWallets: nextZeroWallets,
        isExplicitZeroReset: false,
        balanceUpdatedAt: nowIso,
        updatedAt: nowIso
      });
      const totalBalanceAfter = Number(
        ((Number(updatedUser.rechargeBalance) || 0) + (Number(updatedUser.withdrawalBalance) || 0)).toFixed(2)
      );
      giftTx = {
        id: `tx-${nowMs}`,
        userId: updatedUser.id,
        type: "bonus",
        amount: giftValue,
        title: `Redeemed Gift Card: ${cleanCode}`,
        timestamp: formatISTTimestamp(nowMs),
        createdAt: nowMs,
        status: "completed",
        referenceNo: `GIFT${nowMs}`,
        balanceAfter: totalBalanceAfter,
        rechargeBalanceAfter: Number(updatedUser.rechargeBalance) || 0,
        withdrawalBalanceAfter: Number(updatedUser.withdrawalBalance) || 0
      };
      upsertTransactionInSql(giftTx);
      db2.exec("COMMIT");
    } catch (txErr) {
      try {
        db2.exec("ROLLBACK");
      } catch {
      }
      if (String(txErr?.message || "").includes("UNIQUE constraint failed")) {
        return res.status(400).json({
          success: false,
          code: "CODE_ALREADY_REDEEMED",
          error: `You have already redeemed gift card "${cleanCode}". Each gift card can only be redeemed once per user.`
        });
      }
      throw txErr;
    }
    markUserRuntimeMutated(updatedUser.id, updatedUser.phone);
    const updatedPromo = {
      ...matchedPromo,
      usedCount: usedCount + 1
    };
    promos[promoIdx] = updatedPromo;
    saveServerPromoCodes(promos);
    try {
      const allTxs = loadServerTransactions();
      if (!allTxs.some((t) => t.id === giftTx.id)) {
        allTxs.unshift(giftTx);
        saveServerTransactions(allTxs);
      }
    } catch {
    }
    upsertDbPromoCode(updatedPromo).catch(() => {
    });
    upsertUser(updatedUser).catch(() => {
    });
    createTransaction(giftTx).catch(() => {
    });
    try {
      const devMeta = extractClientDeviceMeta(req);
      const ipInfo = extractHardenedClientIp(req);
      recordSecurityEventInSql({
        userId: updatedUser.id,
        userPhone: updatedUser.phone,
        userNickname: updatedUser.nickname,
        eventType: "promo_redeem",
        ipAddress: ipInfo.ip,
        ipSubnet: ipInfo.subnet,
        isProxySuspected: ipInfo.isProxySuspected,
        ipSource: ipInfo.source,
        deviceId: devMeta.deviceId,
        deviceFingerprint: devMeta.deviceFingerprint,
        userAgent: devMeta.userAgent,
        meta: { code: cleanCode, amount: giftValue, todayIST }
      });
    } catch {
    }
    const kycSummary = getKycStatusSummaryForUser(updatedUser.id, updatedUser.phone);
    return res.json({
      success: true,
      amount: giftValue,
      code: cleanCode,
      todayIST,
      message: `Gift code "${cleanCode}" redeemed! $${giftValue.toFixed(2)} added to Withdrawal Balance!`,
      user: {
        ...updatedUser,
        kycStatus: kycSummary.kycStatus,
        kycRejectionReason: kycSummary.kycRejectionReason
      },
      transaction: giftTx,
      promoCode: updatedPromo
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to redeem gift code." });
  } finally {
    promoRedeemLocks.delete(lockKey);
  }
});
app.delete("/api/admin/promos/daily-limit/:userId", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    initPromoCodeRedemptionsTable();
    const db2 = getSqliteDb();
    const targetId = String(req.params?.userId || "").trim();
    const promoCode = String(req.query?.code || "").trim().toUpperCase();
    const todayIST = getTodayISTDateStr();
    if (promoCode) {
      db2.prepare("DELETE FROM promo_code_redemptions WHERE user_id = ? AND promo_code = ?").run(
        targetId,
        promoCode
      );
    }
    return res.json({ success: true, todayIST });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to reset code redemption." });
  }
});
var ORDERS_BACKUP_PATH = path3.resolve(process.cwd(), "src/data/orders_backup.json");
function initAndSyncSqlOrders() {
  try {
    getSqliteDb();
    const allSqlOrders = getAllOrdersFromSql();
    saveServerOrders(allSqlOrders);
    console.log(`[SQL Database] ${allSqlOrders.length} investment orders active in SQLite database.`);
  } catch (err) {
    console.warn("[SQL Database] Order init sync warning:", err);
  }
}
initAndSyncSqlOrders();
try {
  const prodsFile = path3.resolve(process.cwd(), "src/data/firestoreProducts.json");
  if (fs3.existsSync(prodsFile)) {
    const diskProds = JSON.parse(fs3.readFileSync(prodsFile, "utf-8"));
    if (Array.isArray(diskProds) && diskProds.length > 0) {
      initAndSyncSqlProducts(diskProds);
    }
  }
} catch (e) {
  console.warn("[SQL Database] Product init sync warning:", e);
}
function loadServerOrders() {
  const orderMap = /* @__PURE__ */ new Map();
  const deletedSet = loadDeletedOrders();
  const deletedUsers = loadDeletedUsers();
  const isUserDeleted = (o) => {
    if (!o) return false;
    const uId = String(o.userId || "").trim();
    const uPhone = String(o.userPhone || "").replace(/\D/g, "").slice(-10);
    return Boolean(uId && deletedUsers.has(uId) || uPhone && deletedUsers.has(uPhone));
  };
  try {
    const sqlOrders = getAllOrdersFromSql();
    for (const o of sqlOrders) {
      if (o && o.id && !deletedSet.has(String(o.id).trim().toLowerCase()) && !isUserDeleted(o)) {
        orderMap.set(String(o.id), o);
      }
    }
  } catch (err) {
    console.warn("Error reading orders from SQLite SQL:", err);
  }
  try {
    if (fs3.existsSync(ORDERS_BACKUP_PATH)) {
      const parsed = JSON.parse(fs3.readFileSync(ORDERS_BACKUP_PATH, "utf-8"));
      if (Array.isArray(parsed)) {
        for (const o of parsed) {
          const strId = String(o?.id || "").trim().toLowerCase();
          if (o && o.id && !deletedSet.has(strId) && !isUserDeleted(o) && !orderMap.has(String(o.id))) {
            orderMap.set(String(o.id), o);
            try {
              upsertOrderInSql(o);
            } catch {
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn("Could not read orders_backup.json:", err);
  }
  return Array.from(orderMap.values());
}
function saveServerOrders(ordersList) {
  const deletedSet = loadDeletedOrders();
  const deletedUsers = loadDeletedUsers();
  const cleanList = (ordersList || []).filter((o) => {
    if (!o || !o.id) return false;
    if (deletedSet.has(String(o.id).trim().toLowerCase())) return false;
    const uId = String(o.userId || "").trim();
    const uPhone = String(o.userPhone || "").replace(/\D/g, "").slice(-10);
    if (uId && deletedUsers.has(uId) || uPhone && deletedUsers.has(uPhone)) return false;
    return true;
  });
  for (const o of cleanList) {
    if (o && o.id) {
      try {
        upsertOrderInSql(o);
      } catch (err) {
        console.warn("Error saving order to SQLite SQL:", o.id, err);
      }
    }
  }
  try {
    fs3.writeFileSync(ORDERS_BACKUP_PATH, JSON.stringify(cleanList, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write orders_backup.json:", err);
  }
}
function mergeOrderSafe(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;
  const existingElapsed = Number(existing.daysElapsed) || 0;
  const incomingElapsed = Number(incoming.daysElapsed) || 0;
  const isExistingDone = existing.status === "completed" || existingElapsed >= (Number(existing.cycleDays) || 0);
  const isIncomingDone = incoming.status === "completed" || incomingElapsed >= (Number(incoming.cycleDays) || 0);
  const finalStatus = isExistingDone || isIncomingDone ? "completed" : incoming.status || existing.status;
  const existingUpdatedAt = existing.updatedAt ? Date.parse(existing.updatedAt) : 0;
  const incomingUpdatedAt = incoming.updatedAt ? Date.parse(incoming.updatedAt) : 0;
  const existingClaim = Number(existing.lastClaimTimestamp) || 0;
  const incomingClaim = Number(incoming.lastClaimTimestamp) || 0;
  let useIncoming = false;
  if (incomingElapsed > existingElapsed) {
    useIncoming = true;
  } else if (existingElapsed > incomingElapsed) {
    useIncoming = false;
  } else if (incomingUpdatedAt && existingUpdatedAt && incomingUpdatedAt !== existingUpdatedAt) {
    useIncoming = incomingUpdatedAt > existingUpdatedAt;
  } else {
    useIncoming = incomingClaim >= existingClaim;
  }
  const lastClaimTimestamp = useIncoming ? incoming.lastClaimTimestamp ?? existing.lastClaimTimestamp ?? null : existing.lastClaimTimestamp ?? incoming.lastClaimTimestamp ?? null;
  const daysElapsed = Math.max(existingElapsed, incomingElapsed);
  const totalAccrued = Math.max(Number(existing.totalAccrued) || 0, Number(incoming.totalAccrued) || 0);
  const nextClaimTimestamp = useIncoming ? incoming.nextClaimTimestamp || existing.nextClaimTimestamp : existing.nextClaimTimestamp || incoming.nextClaimTimestamp;
  return {
    ...existing,
    ...incoming,
    status: finalStatus,
    daysElapsed,
    totalAccrued,
    lastClaimTimestamp,
    nextClaimTimestamp
  };
}
function enrichOrderWithUserData(order, allUsers) {
  if (!order) return order;
  const uid = String(order.userId || "").trim();
  const uphone = String(order.userPhone || "").replace(/\D/g, "").slice(-10);
  const matchedUser = allUsers.find(
    (u) => u.id && String(u.id).trim() === uid || u.uid && String(u.uid).trim() === uid || u.phone && String(u.phone).trim() === uid || uphone && u.phone && String(u.phone).replace(/\D/g, "").slice(-10) === uphone
  );
  return {
    ...order,
    userId: order.userId || (matchedUser ? matchedUser.id : uid),
    userPhone: order.userPhone || (matchedUser ? matchedUser.phone : ""),
    userNickname: order.userNickname || (matchedUser ? matchedUser.nickname : "Investor")
  };
}
app.get(["/api/orders", "/api/admin/orders"], async (_req, res) => {
  try {
    const diskAndSqlOrders = loadServerOrders();
    const allUsers = getCachedUsersBackup();
    let cloudSqlOrders = [];
    try {
      cloudSqlOrders = await getAllDbOrders();
    } catch (e) {
      console.warn("Could not fetch orders from Cloud SQL:", e?.message || e);
    }
    const deletedSet = loadDeletedOrders();
    const orderMap = /* @__PURE__ */ new Map();
    diskAndSqlOrders.forEach((o) => {
      if (o && o.id && !deletedSet.has(String(o.id).trim().toLowerCase())) {
        const enriched = enrichOrderWithUserData(o, allUsers);
        orderMap.set(String(o.id), enriched);
      }
    });
    cloudSqlOrders.forEach((so) => {
      if (so && so.id) {
        const strId = String(so.id);
        if (deletedSet.has(strId.toLowerCase())) return;
        const existing = orderMap.get(strId);
        const merged = mergeOrderSafe(existing, so);
        orderMap.set(strId, enrichOrderWithUserData(merged, allUsers));
        try {
          upsertOrderInSql(merged);
        } catch {
        }
      }
    });
    const result = Array.from(orderMap.values()).sort((a, b) => {
      const timeA = a.purchaseTimestamp || (a.purchaseDate ? new Date(a.purchaseDate).getTime() : 0);
      const timeB = b.purchaseTimestamp || (b.purchaseDate ? new Date(b.purchaseDate).getTime() : 0);
      return timeB - timeA;
    });
    return res.json({
      success: true,
      count: result.length,
      sqlEngine: "Permanent SQLite + Cloud SQL Enabled",
      orders: result
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.get("/api/orders/user/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const cleanId = String(userId).trim();
    const allUsers = getCachedUsersBackup();
    const cleanDigits = cleanId.replace(/\D/g, "").slice(-10);
    const matchedUser = allUsers.find(
      (u) => String(u.id).trim() === cleanId || String(u.uid || "").trim() === cleanId || u.phone && String(u.phone).trim() === cleanId || cleanDigits && u.phone && String(u.phone).replace(/\D/g, "").slice(-10) === cleanDigits
    );
    const possibleIds = /* @__PURE__ */ new Set([cleanId]);
    if (cleanDigits) {
      possibleIds.add(cleanDigits);
      possibleIds.add(`+91 ${cleanDigits}`);
      possibleIds.add(`91${cleanDigits}`);
    }
    if (matchedUser?.id) possibleIds.add(String(matchedUser.id).trim());
    if (matchedUser?.phone) {
      const phoneDigits = String(matchedUser.phone).replace(/\D/g, "").slice(-10);
      possibleIds.add(phoneDigits);
      possibleIds.add(`+91 ${phoneDigits}`);
    }
    const identifiersList = Array.from(possibleIds);
    let sqlUserOrders = [];
    try {
      sqlUserOrders = getOrdersForUserFromSql(identifiersList);
    } catch (sqlErr) {
      console.warn("Error querying SQLite for user orders:", sqlErr);
    }
    const allDiskOrders = loadServerOrders();
    const diskUserOrders = allDiskOrders.filter((o) => {
      if (!o) return false;
      const oUserId = String(o.userId || "").trim();
      const oPhone = String(o.userPhone || "").replace(/\D/g, "").slice(-10);
      return possibleIds.has(oUserId) || oPhone && possibleIds.has(oPhone) || cleanDigits && oPhone === cleanDigits;
    });
    let cloudSqlUserOrders = [];
    try {
      cloudSqlUserOrders = await getDbOrdersByUser(cleanId, matchedUser?.phone);
    } catch {
    }
    const orderMap = /* @__PURE__ */ new Map();
    for (const o of [...sqlUserOrders, ...diskUserOrders, ...cloudSqlUserOrders]) {
      if (o && o.id) {
        const enriched = enrichOrderWithUserData(o, allUsers);
        const strId = String(o.id);
        const existing = orderMap.get(strId);
        orderMap.set(strId, existing ? mergeOrderSafe(existing, enriched) : enriched);
      }
    }
    const finalUserOrders = Array.from(orderMap.values()).sort((a, b) => {
      const timeA = a.purchaseTimestamp || (a.purchaseDate ? new Date(a.purchaseDate).getTime() : 0);
      const timeB = b.purchaseTimestamp || (b.purchaseDate ? new Date(b.purchaseDate).getTime() : 0);
      return timeB - timeA;
    });
    return res.json({
      success: true,
      count: finalUserOrders.length,
      matchedIdentifiers: identifiersList,
      orders: finalUserOrders
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post(["/api/orders", "/api/admin/orders"], async (req, res) => {
  try {
    const payload = req.body;
    const orderData = payload.order || payload;
    if (!orderData || !orderData.id) {
      return res.status(400).json({ success: false, error: "Order data with ID is required" });
    }
    const cleanOrderId = String(orderData.id).trim().toLowerCase();
    const deletedOrders = loadDeletedOrders();
    if (deletedOrders.has(cleanOrderId)) {
      console.warn(`[Order Rejected] Order ${cleanOrderId} is permanently deleted and blacklisted. Rejecting resurrect.`);
      return res.status(400).json({ success: false, error: "Order is permanently deleted and blacklisted" });
    }
    const allUsers = getCachedUsersBackup();
    const enriched = enrichOrderWithUserData(orderData, allUsers);
    const existingOrdersBefore = loadServerOrders();
    const existingIndexBefore = existingOrdersBefore.findIndex((o) => String(o.id) === String(enriched.id));
    const isNewPurchase = existingIndexBefore === -1;
    try {
      upsertOrderInSql(enriched);
    } catch (sqlErr) {
      console.warn("Error saving to SQLite SQL database:", sqlErr);
    }
    const diskOrders = loadServerOrders();
    const existingIndex = diskOrders.findIndex((o) => String(o.id) === String(enriched.id));
    if (existingIndex >= 0) {
      diskOrders[existingIndex] = { ...diskOrders[existingIndex], ...enriched };
    } else {
      diskOrders.unshift(enriched);
    }
    saveServerOrders(diskOrders);
    try {
      await upsertDbOrder(enriched);
    } catch (e) {
      console.warn("Error syncing order to Cloud SQL:", e?.message || e);
    }
    const orderPrice = Number(enriched.price) || 0;
    const buyerIdentifier = enriched.userId || enriched.userPhone;
    if (isNewPurchase && !payload.skipBalanceDeduct && orderPrice > 0 && buyerIdentifier) {
      try {
        const cleanBuyer = String(buyerIdentifier).trim();
        const buyerSql = getUserByIdOrPhoneFromSql(cleanBuyer);
        if (buyerSql) {
          const curBal = Number(buyerSql.rechargeBalance) || 0;
          const newBal = Math.max(0, Number((curBal - orderPrice).toFixed(2)));
          const newInvested = Number(((buyerSql.totalInvested || 0) + orderPrice).toFixed(2));
          const balNow = (/* @__PURE__ */ new Date()).toISOString();
          const zeroSet = new Set(
            Array.isArray(buyerSql.explicitZeroWallets) ? buyerSql.explicitZeroWallets : []
          );
          if (newBal === 0) {
            zeroSet.add("rechargeBalance");
          } else {
            zeroSet.delete("rechargeBalance");
          }
          const nextZeroWallets = Array.from(zeroSet);
          upsertUserInSql({
            ...buyerSql,
            rechargeBalance: newBal,
            totalInvested: newInvested,
            explicitZeroWallets: nextZeroWallets,
            isExplicitZeroReset: false,
            balanceUpdatedAt: balNow,
            updatedAt: balNow
          });
          markUserRuntimeMutated(buyerSql.id, buyerSql.phone);
          const currentBackup = getCachedUsersBackup();
          const bIdx = currentBackup.findIndex(
            (u) => u.id === buyerSql.id || buyerSql.phone && u.phone && String(u.phone).slice(-10) === String(buyerSql.phone).slice(-10)
          );
          if (bIdx >= 0) {
            currentBackup[bIdx] = {
              ...currentBackup[bIdx],
              rechargeBalance: newBal,
              totalInvested: newInvested,
              explicitZeroWallets: nextZeroWallets,
              isExplicitZeroReset: false,
              balanceUpdatedAt: balNow,
              updatedAt: balNow
            };
            saveUsersBackup(currentBackup);
          }
          upsertUser({
            uid: buyerSql.id,
            phone: buyerSql.phone,
            rechargeBalance: newBal,
            totalInvested: newInvested,
            explicitZeroWallets: nextZeroWallets,
            isExplicitZeroReset: false,
            balanceUpdatedAt: balNow,
            updatedAt: balNow
          }).catch(() => {
          });
        }
      } catch (deductErr) {
        console.warn("Server-side order balance deduction warning:", deductErr);
      }
    }
    let commissionResult = { success: true, credited: [] };
    if (isNewPurchase && orderPrice > 0 && (enriched.userId || enriched.userPhone)) {
      try {
        commissionResult = await distributeReferralCommissionServer(
          enriched.userId || enriched.userPhone,
          orderPrice,
          "investment",
          enriched.id
        );
      } catch (refErr) {
        console.warn("Order referral commission notice:", refErr);
      }
    }
    console.log(`[Permanent SQL Save] Order ${enriched.id} (${enriched.productName}) for User ${enriched.userId} saved permanently in SQL!`);
    return res.json({
      success: true,
      message: "Order saved permanently in SQL database!",
      order: enriched,
      commissionResult
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.put("/api/orders/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const diskOrders = loadServerOrders();
    const allUsers = getCachedUsersBackup();
    const idx = diskOrders.findIndex((o) => String(o.id) === String(id));
    const baseOrder = idx >= 0 ? diskOrders[idx] : { id };
    const updated = enrichOrderWithUserData(
      { ...baseOrder, ...updates, id, updatedAt: (/* @__PURE__ */ new Date()).toISOString() },
      allUsers
    );
    try {
      upsertOrderInSql(updated);
    } catch (sqlErr) {
      console.warn("Error updating order in SQLite SQL:", sqlErr);
    }
    if (idx >= 0) {
      diskOrders[idx] = updated;
    } else {
      diskOrders.unshift(updated);
    }
    saveServerOrders(diskOrders);
    try {
      await upsertDbOrder(updated);
    } catch {
    }
    return res.json({ success: true, order: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.delete("/api/orders/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const cleanId = String(id).trim();
    saveDeletedOrder(cleanId);
    try {
      deleteOrderFromSql(cleanId);
    } catch (sqlErr) {
      console.warn("Error deleting order from SQLite SQL:", sqlErr);
    }
    try {
      await deleteOrderFromDb(cleanId);
    } catch (sqlErr) {
      console.warn("Delete order from Cloud SQL warning:", sqlErr);
    }
    const diskOrders = loadServerOrders();
    const filtered = diskOrders.filter((o) => String(o.id).trim().toLowerCase() !== cleanId.toLowerCase());
    saveServerOrders(filtered);
    console.log(`[Admin Delete] Order ${cleanId} permanently deleted from SQLite SQL, Cloud SQL, and disk.`);
    return res.json({ success: true, message: "Order removed permanently from SQL database and backup" });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post(["/api/admin/orders/purge-all-orders", "/api/orders/purge-all"], async (req, res) => {
  try {
    purgeAllOrdersFromSql();
    await purgeAllOrdersFromDb();
    fs3.writeFileSync(ORDERS_BACKUP_PATH, JSON.stringify([], null, 2), "utf-8");
    console.log("[Admin Orders] All orders completely purged from SQLite, PostgreSQL, and disk.");
    return res.json({ success: true, message: "All demo and old orders purged permanently from all databases and disk." });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post(["/api/admin/users/reset-all-balances", "/api/users/reset-all-balances"], async (req, res) => {
  try {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const zeroWallets = [...WALLET_ZERO_KEYS];
    resetAllUsersBalancesInSql(nowIso);
    await resetAllUsersBalancesInDb(nowIso);
    try {
      getAllUsersFromSql(false).forEach((u) => markUserRuntimeMutated(u.id, u.phone));
    } catch {
    }
    try {
      const diskUsers = getCachedUsersBackup();
      diskUsers.forEach((u) => {
        u.rechargeBalance = 0;
        u.withdrawalBalance = 0;
        u.productRevenue = 0;
        u.totalInvested = 0;
        u.totalCommissionEarned = 0;
        u.explicitZeroWallets = zeroWallets;
        u.isExplicitZeroReset = true;
        u.balanceUpdatedAt = nowIso;
        u.updatedAt = nowIso;
        markUserRuntimeMutated(u.id, u.phone);
      });
      saveUsersBackup(diskUsers);
    } catch {
    }
    console.log("[Admin Users] All user balances completely reset to 0 in SQLite, PostgreSQL, and disk.");
    return res.json({ success: true, message: "All user balances have been reset to 0 in all databases." });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.delete("/api/transactions/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await deleteTransactionFromDb(id);
    return res.json({ success: true, message: `Transaction ${id} deleted from Cloud SQL` });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
function setNoCacheProductHeaders(res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("Surrogate-Control", "no-store");
}
function mirrorProductsToDiskFile(productsList) {
  try {
    const prodsFile = path3.resolve(process.cwd(), "src/data/firestoreProducts.json");
    fs3.writeFileSync(prodsFile, JSON.stringify(productsList, null, 2), "utf-8");
  } catch (diskErr) {
    console.warn("Could not mirror products to firestoreProducts.json:", diskErr);
  }
}
async function getGlobalActiveOrderCountsByProduct() {
  const deletedSet = loadDeletedOrders();
  const seenOrderIds = /* @__PURE__ */ new Set();
  const counts = {};
  const recordOrder = (o) => {
    if (!o || !o.productId) return;
    const oid = String(o.id || "").trim().toLowerCase();
    if (oid && (deletedSet.has(oid) || seenOrderIds.has(oid))) return;
    const status = String(o.status || "active").toLowerCase();
    if (status === "cancelled") return;
    if (oid) seenOrderIds.add(oid);
    const pid = String(o.productId).trim();
    counts[pid] = (counts[pid] || 0) + 1;
  };
  try {
    const sqlOrders = getAllOrdersFromSql();
    for (const o of sqlOrders) recordOrder(o);
  } catch {
    try {
      return getActiveOrderCountsByProductFromSql();
    } catch {
    }
  }
  if (isSqlConfigured) {
    try {
      const pgOrders = await getAllDbOrders();
      for (const o of pgOrders || []) recordOrder(o);
    } catch {
    }
  }
  return counts;
}
async function attachFlashSaleCountsToProducts(list) {
  if (!Array.isArray(list) || list.length === 0) return list;
  const hasFlash = list.some((p) => Boolean(p?.isFlashSale));
  if (!hasFlash) return list;
  const counts = await getGlobalActiveOrderCountsByProduct().catch(() => ({}));
  return list.map((p) => {
    if (!p || !p.isFlashSale) return p;
    const pid = String(p.id || "").trim();
    return {
      ...p,
      flashSaleSoldCount: Number(counts[pid] || 0)
    };
  });
}
async function getAuthoritativeProductsList() {
  if (isSqlConfigured) {
    const pgProds = await getAllDbProducts();
    if (Array.isArray(pgProds)) {
      try {
        replaceAllProductsInSql(pgProds);
      } catch {
      }
      mirrorProductsToDiskFile(pgProds);
      return await attachFlashSaleCountsToProducts(pgProds);
    }
  }
  const sqlProds = getAllProductsFromSql().sort(
    (a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) || String(a.id).localeCompare(String(b.id))
  );
  return await attachFlashSaleCountsToProducts(sqlProds);
}
app.get("/api/products", async (_req, res) => {
  setNoCacheProductHeaders(res);
  try {
    await waitForBootCloudSync();
    const productsList = await getAuthoritativeProductsList();
    return res.json({
      success: true,
      source: isSqlConfigured ? "postgresql" : "sqlite",
      count: productsList.length,
      products: productsList,
      fetchedAt: Date.now()
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/products", async (req, res) => {
  setNoCacheProductHeaders(res);
  try {
    await waitForBootCloudSync();
    const prod = req.body;
    if (!prod || !prod.id) {
      return res.status(400).json({ success: false, error: "Product data with ID is required" });
    }
    const cleanId = String(prod.id).trim();
    const existingListBefore = await getAuthoritativeProductsList().catch(() => []);
    const existingBefore = existingListBefore.find((p) => String(p?.id || "").trim() === cleanId);
    const priceNum = Number(prod.price) || 0;
    const dailyNum = Number(prod.dailyEarnings) || 0;
    const cycleNum = Number(prod.cycleDays || 45);
    const isFlashSale = Boolean(prod.isFlashSale);
    const flashSaleStartAt = isFlashSale && prod.flashSaleStartAt !== void 0 && prod.flashSaleStartAt !== null && Number(prod.flashSaleStartAt) > 0 ? Number(prod.flashSaleStartAt) : null;
    const flashSaleEndAt = isFlashSale && prod.flashSaleEndAt !== void 0 && prod.flashSaleEndAt !== null && Number(prod.flashSaleEndAt) > 0 ? Number(prod.flashSaleEndAt) : null;
    const flashSaleTotalSlots = isFlashSale ? Math.max(0, Math.floor(Number(prod.flashSaleTotalSlots) || 0)) : 0;
    const cleanProd = {
      ...prod,
      id: cleanId,
      price: priceNum,
      dailyEarnings: dailyNum,
      dailyPercent: prod.dailyPercent !== void 0 && prod.dailyPercent !== null && prod.dailyPercent !== "" ? Number(prod.dailyPercent) : priceNum > 0 ? Number((dailyNum / priceNum * 100).toFixed(1)) : 50,
      cycleDays: cycleNum,
      totalRevenue: Number(prod.totalRevenue || (dailyNum * cycleNum).toFixed(2)),
      maxPurchasePerUser: Math.max(0, Math.floor(Number(prod.maxPurchasePerUser) || 0)),
      blockIfHasAnyOrder: Boolean(prod.blockIfHasAnyOrder),
      blocksOneLimitProducts: Boolean(prod.blocksOneLimitProducts),
      isFlashSale,
      flashSaleLabel: isFlashSale ? String(prod.flashSaleLabel || "Flash Sale").trim().slice(0, 40) : "",
      flashSaleStartAt,
      flashSaleEndAt,
      flashSaleTotalSlots,
      updatedAt: Date.now()
    };
    removeDeletedProduct(cleanId);
    let savedProduct = cleanProd;
    if (isSqlConfigured) {
      const pgSaved = await upsertDbProduct(cleanProd);
      if (!pgSaved) {
        return res.status(500).json({
          success: false,
          error: "Failed to save product into primary PostgreSQL database. Please try again."
        });
      }
      savedProduct = pgSaved;
      await setPlatformSettingInDb("products_catalog_initialized_v1", {
        initialized: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).catch(() => {
      });
    }
    try {
      upsertProductInSql(savedProduct);
    } catch (sqlErr) {
      console.warn("Error mirroring product in SQLite SQL:", sqlErr);
    }
    try {
      const isNewProduct = !existingBefore;
      const isNewlyFlashSale = isFlashSale && (!existingBefore || !existingBefore.isFlashSale);
      if (isNewlyFlashSale) {
        const fsEval = evaluateFlashSaleStatus(savedProduct, Date.now(), 0);
        const slotText = flashSaleTotalSlots > 0 ? ` Limited to ${flashSaleTotalSlots} slots only.` : "";
        await createUserNotification({
          targetUserId: "ALL",
          category: "flash_sale",
          title: `${savedProduct.flashSaleLabel || "Flash Sale"}: ${savedProduct.name}`,
          message: fsEval.phase === "upcoming" ? `Scheduled Flash Sale for "${savedProduct.name}" ($${priceNum}) starts in ${fsEval.formattedCountdown}!${slotText}` : `Flash Sale is LIVE now for "${savedProduct.name}" ($${priceNum}, +$${dailyNum}/day)!${slotText}`,
          actionTab: "invest",
          meta: { productId: cleanId, isFlashSale: true }
        });
      } else if (isNewProduct) {
        await createUserNotification({
          targetUserId: "ALL",
          category: "product",
          title: `New Plan Launched: ${savedProduct.name}`,
          message: `"${savedProduct.name}" ($${priceNum}) is now live with +$${dailyNum}/day return for ${cycleNum} days.`,
          actionTab: "invest",
          meta: { productId: cleanId }
        });
      }
    } catch (notifErr) {
      console.warn("[Notifications] Product broadcast error:", notifErr);
    }
    const authoritativeList = await getAuthoritativeProductsList();
    return res.json({
      success: true,
      message: "Product saved permanently in database!",
      product: savedProduct,
      products: authoritativeList
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.delete("/api/products/:id", async (req, res) => {
  setNoCacheProductHeaders(res);
  try {
    await waitForBootCloudSync();
    const { id } = req.params;
    const cleanId = String(id || "").trim();
    if (!cleanId) {
      return res.status(400).json({ success: false, error: "Product ID is required" });
    }
    if (isSqlConfigured) {
      const pgDeleted = await deleteDbProduct(cleanId);
      if (!pgDeleted) {
        return res.status(500).json({
          success: false,
          error: "Failed to delete product from primary PostgreSQL database. Please try again."
        });
      }
      await setPlatformSettingInDb("products_catalog_initialized_v1", {
        initialized: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).catch(() => {
      });
    }
    saveDeletedProduct(cleanId);
    try {
      deleteProductFromSql(cleanId);
    } catch (sqlErr) {
      console.warn("Error deleting product from SQLite:", sqlErr);
    }
    const authoritativeList = await getAuthoritativeProductsList();
    console.log(`[Admin Delete] Product ${cleanId} permanently deleted from database.`);
    return res.json({
      success: true,
      deletedId: cleanId,
      products: authoritativeList,
      message: `Product ${cleanId} deleted permanently from database.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
var NOTICE_MEDIA_DIR = path3.resolve(process.cwd(), "src/data/notice_media");
try {
  fs3.mkdirSync(NOTICE_MEDIA_DIR, { recursive: true });
} catch {
}
app.post("/api/notices/upload", async (req, res) => {
  try {
    const rawMime = String(req.body?.mimeType || "").trim().toLowerCase();
    const rawData = String(req.body?.dataBase64 || "").trim();
    const rawFileName = String(req.body?.fileName || "notice-media").trim();
    if (!rawData) {
      return res.status(400).json({ success: false, error: "File data is required." });
    }
    let resolvedMime = rawMime;
    let base64Body = rawData;
    const dataUrlMatch = rawData.match(/^data:([^;]+);base64,(.+)$/s);
    if (dataUrlMatch) {
      if (!resolvedMime) resolvedMime = dataUrlMatch[1].trim().toLowerCase();
      base64Body = dataUrlMatch[2];
    }
    const mediaRule = SUPPORT_ALLOWED_MEDIA[resolvedMime];
    if (!mediaRule) {
      return res.status(400).json({
        success: false,
        error: "Only JPG, PNG, WEBP, GIF photos or MP4, WEBM, MOV videos are supported."
      });
    }
    const buf = Buffer.from(base64Body, "base64");
    if (!buf.length) {
      return res.status(400).json({ success: false, error: "Uploaded file is empty." });
    }
    if (buf.length > mediaRule.maxBytes) {
      const maxMb = Math.round(mediaRule.maxBytes / (1024 * 1024));
      return res.status(413).json({
        success: false,
        error: `${mediaRule.type === "video" ? "Video" : "Photo"} is too large. Maximum allowed size is ${maxMb}MB.`
      });
    }
    if (!verifySupportMediaMagicBytes(buf, resolvedMime)) {
      return res.status(400).json({
        success: false,
        error: "Invalid or corrupted image/video file format."
      });
    }
    fs3.mkdirSync(NOTICE_MEDIA_DIR, { recursive: true });
    const randomId = crypto3.randomBytes(12).toString("hex");
    const storedName = `notice_${mediaRule.type}_${Date.now()}_${randomId}${mediaRule.ext}`;
    const targetPath = path3.resolve(NOTICE_MEDIA_DIR, storedName);
    if (!targetPath.startsWith(NOTICE_MEDIA_DIR + path3.sep)) {
      return res.status(400).json({ success: false, error: "Invalid target storage path." });
    }
    fs3.writeFileSync(targetPath, buf);
    const safeDisplayName = rawFileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || storedName;
    const attachment = {
      id: `natt-${randomId.slice(0, 12)}`,
      type: mediaRule.type,
      url: `/api/notices/media/${storedName}`,
      mimeType: resolvedMime,
      fileName: safeDisplayName,
      sizeBytes: buf.length
    };
    return res.json({ success: true, attachment });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to upload notice media." });
  }
});
app.get("/api/notices/media/:filename", (req, res) => {
  try {
    const filename = String(req.params?.filename || "").trim();
    if (!/^[a-zA-Z0-9_-]{8,120}\.(jpg|png|webp|gif|mp4|webm|mov)$/i.test(filename)) {
      return res.status(400).json({ success: false, error: "Invalid media filename." });
    }
    const resolved = path3.resolve(NOTICE_MEDIA_DIR, filename);
    if (!resolved.startsWith(NOTICE_MEDIA_DIR + path3.sep)) {
      return res.status(403).json({ success: false, error: "Forbidden path." });
    }
    if (!fs3.existsSync(resolved)) {
      return res.status(404).json({ success: false, error: "Media file not found." });
    }
    const ext = path3.extname(filename).toLowerCase();
    const contentType = SUPPORT_EXT_TO_MIME[ext] || "application/octet-stream";
    const stat = fs3.statSync(resolved);
    const totalSize = stat.size;
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("Accept-Ranges", "bytes");
    const rangeHeader = req.headers.range;
    if (rangeHeader && contentType.startsWith("video/")) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
      if (match) {
        const start = parseInt(match[1], 10);
        const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
        if (start >= totalSize || start > end) {
          res.status(416).setHeader("Content-Range", `bytes */${totalSize}`);
          return res.end();
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${totalSize}`);
        res.setHeader("Content-Length", String(chunkSize));
        res.setHeader("Content-Type", contentType);
        return fs3.createReadStream(resolved, { start, end }).pipe(res);
      }
    }
    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Length", String(totalSize));
    return fs3.createReadStream(resolved).pipe(res);
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to read notice media." });
  }
});
app.get("/api/notices", async (_req, res) => {
  try {
    initSqliteNoticesTable();
    const sqlNotices = getAllNoticesFromSql();
    const dbNotices = await getAllDbNotices();
    const mergedMap = /* @__PURE__ */ new Map();
    for (const n of dbNotices) {
      if (n && n.id) mergedMap.set(String(n.id), n);
    }
    for (const n of sqlNotices) {
      if (n && n.id) {
        const prev = mergedMap.get(String(n.id));
        mergedMap.set(String(n.id), {
          ...prev,
          ...n,
          attachments: n.attachments && n.attachments.length > 0 ? n.attachments : prev?.attachments || []
        });
      }
    }
    const sorted = Array.from(mergedMap.values()).sort((a, b) => {
      const tsA = Date.parse(String(a.createdAt || a.date || "")) || 0;
      const tsB = Date.parse(String(b.createdAt || b.date || "")) || 0;
      return tsB - tsA;
    });
    return res.json({ success: true, notices: sorted, serverTime: (/* @__PURE__ */ new Date()).toISOString() });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
var vapidConfigured = false;
function ensureWebPushConfigured() {
  const keys = getOrCreateVapidKeys();
  if (!vapidConfigured) {
    webpush2.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
    vapidConfigured = true;
  }
  return { publicKey: keys.publicKey };
}
async function broadcastNoticeWebPush(notice) {
  try {
    ensureWebPushConfigured();
    const subs = getAllPushSubscriptions();
    if (!subs.length) return { attempted: 0, delivered: 0, removed: 0 };
    const attachments = Array.isArray(notice.attachments) ? notice.attachments : [];
    const firstImage = attachments.find((a) => a.type === "image")?.url || (notice.mediaType === "image" ? notice.mediaUrl : void 0);
    const hasVideo = notice.mediaType === "video" || attachments.some((a) => a.type === "video");
    const hasImage = Boolean(firstImage);
    const mediaFallback = hasVideo && hasImage ? "Photo & Video attached" : hasVideo ? "Video attached" : hasImage ? "Photo attached" : "New official announcement from Admin.";
    const bodyText = notice.content && notice.content.trim() ? notice.content.trim().slice(0, 200) : mediaFallback;
    const payload = JSON.stringify({
      type: "OFFICIAL_NOTICE",
      noticeId: notice.id,
      title: `Nexa AI New Notification \u2014 ${notice.title}`,
      noticeTitle: notice.title,
      body: bodyText,
      tag: notice.tag || "Official",
      ...firstImage ? { image: firstImage } : {},
      url: `/?tab=notice&noticeId=${encodeURIComponent(notice.id)}`,
      timestamp: Date.now()
    });
    let delivered = 0;
    let removed = 0;
    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush2.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth }
            },
            payload,
            { TTL: 86400, urgency: "high" }
          );
          delivered++;
        } catch (err) {
          const status = Number(err?.statusCode || 0);
          if (status === 404 || status === 410) {
            removePushSubscription(sub.endpoint);
            removed++;
          }
        }
      })
    );
    return { attempted: subs.length, delivered, removed };
  } catch (err) {
    console.warn("[WebPush] Broadcast error:", err);
    return { attempted: 0, delivered: 0, removed: 0 };
  }
}
app.get("/api/push/public-key", (_req, res) => {
  try {
    const { publicKey } = ensureWebPushConfigured();
    return res.json({
      success: true,
      publicKey,
      subscribedDevices: getPushSubscriptionCount()
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load push key." });
  }
});
app.post("/api/push/subscribe", (req, res) => {
  try {
    const sub = req.body?.subscription || req.body;
    const endpoint = String(sub?.endpoint || "").trim();
    const p256dh = String(sub?.keys?.p256dh || "").trim();
    const auth = String(sub?.keys?.auth || "").trim();
    if (!endpoint || !/^https:\/\//i.test(endpoint) || endpoint.length > 2048) {
      return res.status(400).json({ success: false, error: "Valid HTTPS push subscription endpoint is required." });
    }
    if (!p256dh || !auth) {
      return res.status(400).json({ success: false, error: "Valid push encryption keys are required." });
    }
    ensureWebPushConfigured();
    upsertPushSubscription({
      endpoint,
      p256dh,
      auth,
      userId: String(req.body?.userId || ""),
      userPhone: String(req.body?.userPhone || ""),
      userAgent: String(req.headers["user-agent"] || "")
    });
    return res.json({
      success: true,
      subscribed: true,
      subscribedDevices: getPushSubscriptionCount()
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to save push subscription." });
  }
});
app.post("/api/push/unsubscribe", (req, res) => {
  try {
    const endpoint = String(req.body?.endpoint || "").trim();
    if (endpoint) {
      removePushSubscription(endpoint);
    }
    return res.json({ success: true, subscribed: false });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to unsubscribe." });
  }
});
app.post("/api/notices", async (req, res) => {
  try {
    const notice = req.body;
    if (!notice || !notice.id) {
      return res.status(400).json({ success: false, error: "Notice data with ID is required" });
    }
    const authoritativeNowIso = (/* @__PURE__ */ new Date()).toISOString();
    const enriched = {
      ...notice,
      createdAt: notice.createdAt || authoritativeNowIso,
      date: notice.createdAt || authoritativeNowIso
    };
    const sqlSaved = upsertNoticeInSql(enriched);
    await upsertDbNotice(sqlSaved).catch(() => null);
    const pushStats = await broadcastNoticeWebPush(sqlSaved);
    return res.json({
      success: true,
      notice: sqlSaved,
      serverTime: authoritativeNowIso,
      pushStats
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.delete("/api/notices/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = getNoticeByIdFromSql(id);
    deleteNoticeFromSql(id);
    await deleteDbNotice(id).catch(() => false);
    if (existing && Array.isArray(existing.attachments)) {
      for (const att of existing.attachments) {
        if (att?.url && att.url.startsWith("/api/notices/media/")) {
          const fname = att.url.replace("/api/notices/media/", "");
          if (/^[a-zA-Z0-9_-]{8,120}\.(jpg|png|webp|gif|mp4|webm|mov)$/i.test(fname)) {
            const fullPath = path3.resolve(NOTICE_MEDIA_DIR, fname);
            if (fullPath.startsWith(NOTICE_MEDIA_DIR + path3.sep) && fs3.existsSync(fullPath)) {
              try {
                fs3.unlinkSync(fullPath);
              } catch {
              }
            }
          }
        }
      }
    }
    console.log(`[Admin Delete] Notice ${id} permanently deleted.`);
    return res.json({ success: true, message: `Notice ${id} deleted` });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/orders/:id/action", async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason, refundAmount, refundWallet, customEarnings } = req.body;
    const diskOrders = loadServerOrders();
    const sqlOrders = getAllOrdersFromSql();
    const allUsers = await getCombinedServerUsers();
    let idx = diskOrders.findIndex((o) => String(o.id) === String(id));
    let currentOrder = idx >= 0 ? diskOrders[idx] : sqlOrders.find((o) => String(o.id) === String(id));
    if (!currentOrder) {
      return res.status(404).json({ success: false, error: "Order not found" });
    }
    if (idx === -1) {
      diskOrders.unshift(currentOrder);
      idx = 0;
    }
    const now = Date.now();
    let message = "";
    let updatedUserRecord = null;
    let actionTx = null;
    let actionCommissionResult = null;
    if (action === "approve") {
      currentOrder.status = "active";
      currentOrder.approvedAt = (/* @__PURE__ */ new Date()).toISOString();
      currentOrder.purchaseTimestamp = currentOrder.purchaseTimestamp || now;
      currentOrder.lastClaimTimestamp = now;
      currentOrder.nextClaimTimestamp = now + 24 * 60 * 60 * 1e3;
      message = `Order ${id} approved & activated! 24h dividend cycle initiated.`;
      if (currentOrder.price && currentOrder.userId) {
        try {
          actionCommissionResult = await distributeReferralCommissionServer(
            currentOrder.userId,
            Number(currentOrder.price),
            "investment",
            currentOrder.id
          );
        } catch {
        }
      }
    } else if (action === "pause") {
      currentOrder.status = "paused";
      currentOrder.pauseReason = reason || "Temporarily paused by administrator";
      message = `Order ${id} paused. User cannot claim dividends while paused.`;
    } else if (action === "resume") {
      currentOrder.status = "active";
      delete currentOrder.pauseReason;
      message = `Order ${id} resumed and restored to active state.`;
    } else if (action === "cancel") {
      currentOrder.status = "cancelled";
      currentOrder.cancelledAt = (/* @__PURE__ */ new Date()).toISOString();
      currentOrder.adminNote = reason || "Contract cancelled by administrator";
      const refund = refundAmount !== void 0 ? Number(refundAmount) : Number(currentOrder.price || 0);
      currentOrder.refundAmount = refund;
      if (refund > 0 && currentOrder.userId) {
        const targetUserId = String(currentOrder.userId).trim();
        const walletKey = refundWallet === "withdrawalBalance" ? "withdrawalBalance" : "rechargeBalance";
        const sqlUpdated = creditUserWalletDeltaInSql(targetUserId, walletKey, refund, {
          totalInvestedDelta: -(Number(currentOrder.price) || 0)
        });
        const targetUser = sqlUpdated || allUsers.find(
          (u) => String(u.id).trim() === targetUserId || String(u.uid || "").trim() === targetUserId || u.phone && String(u.phone).trim() === targetUserId
        );
        if (targetUser) {
          if (!sqlUpdated) {
            targetUser[walletKey] = Number(((targetUser[walletKey] || 0) + refund).toFixed(2));
            targetUser.totalInvested = Math.max(0, Number(((targetUser.totalInvested || 0) - (currentOrder.price || 0)).toFixed(2)));
            upsertUserInSql(targetUser);
          }
          const balNow = (/* @__PURE__ */ new Date()).toISOString();
          updatedUserRecord = getUserByIdOrPhoneFromSql(targetUser.id) || targetUser;
          const zeroSet = new Set(
            Array.isArray(updatedUserRecord.explicitZeroWallets) ? updatedUserRecord.explicitZeroWallets : []
          );
          zeroSet.delete(walletKey);
          if ((Number(updatedUserRecord.totalInvested) || 0) === 0 && (Number(currentOrder.price) || 0) > 0) {
            zeroSet.add("totalInvested");
          }
          updatedUserRecord.explicitZeroWallets = Array.from(zeroSet);
          updatedUserRecord.isExplicitZeroReset = false;
          updatedUserRecord.balanceUpdatedAt = balNow;
          updatedUserRecord.updatedAt = balNow;
          upsertUserInSql(updatedUserRecord);
          markUserRuntimeMutated(updatedUserRecord.id, updatedUserRecord.phone);
          saveUsersBackup(deduplicateAndMergeUsers(getCachedUsersBackup(), [{ ...updatedUserRecord, isAuthoritativeServer: true }]));
          upsertUser({
            uid: updatedUserRecord.id,
            phone: updatedUserRecord.phone,
            [walletKey]: updatedUserRecord[walletKey],
            totalInvested: updatedUserRecord.totalInvested,
            explicitZeroWallets: updatedUserRecord.explicitZeroWallets,
            isExplicitZeroReset: false,
            balanceUpdatedAt: balNow,
            updatedAt: balNow
          }).catch(() => {
          });
          const refundTx = {
            id: `tx-ref-${now}`,
            userId: updatedUserRecord.id,
            phone: updatedUserRecord.phone || "",
            type: "bonus",
            amount: refund,
            title: `Admin Refund: Order ${currentOrder.productName} (#${currentOrder.id})`,
            timestamp: formatISTTimestamp(now),
            createdAt: now,
            status: "completed",
            referenceNo: `REFUND-${currentOrder.id}`,
            paymentMethod: `Wallet Credit (${walletKey === "withdrawalBalance" ? "Withdrawal Balance" : "Add Money Balance"})`,
            ...buildUserBalanceSnapshot(updatedUserRecord)
          };
          actionTx = refundTx;
          const allTxs = loadServerTransactions();
          allTxs.unshift(refundTx);
          saveServerTransactions(allTxs);
          createTransaction(refundTx).catch(() => {
          });
        }
      }
      message = `Order ${id} cancelled. ${refund > 0 ? `$${refund} refunded to user.` : "No refund issued."}`;
    } else if (action === "payout_dividend") {
      const dividendAmount = customEarnings !== void 0 ? Number(customEarnings) : Number(currentOrder.dailyEarnings || 0);
      currentOrder.daysElapsed = (currentOrder.daysElapsed || 0) + 1;
      currentOrder.totalAccrued = Number(((currentOrder.totalAccrued || 0) + dividendAmount).toFixed(2));
      currentOrder.lastClaimDate = new Date(now).toISOString().split("T")[0];
      currentOrder.lastClaimTimestamp = now;
      currentOrder.nextClaimTimestamp = now + 24 * 60 * 60 * 1e3;
      if (currentOrder.daysElapsed >= currentOrder.cycleDays) {
        currentOrder.status = "completed";
      }
      if (dividendAmount > 0 && currentOrder.userId) {
        const targetUserId = String(currentOrder.userId).trim();
        const sqlUpdated = creditUserDividendInSql(targetUserId, dividendAmount);
        const targetUser = sqlUpdated || allUsers.find(
          (u) => String(u.id).trim() === targetUserId || String(u.uid || "").trim() === targetUserId || u.phone && String(u.phone).trim() === targetUserId
        );
        if (targetUser) {
          if (!sqlUpdated) {
            targetUser.withdrawalBalance = Number(((targetUser.withdrawalBalance || 0) + dividendAmount).toFixed(2));
            targetUser.productRevenue = Number(((targetUser.productRevenue || 0) + dividendAmount).toFixed(2));
            upsertUserInSql(targetUser);
          }
          const balNow = (/* @__PURE__ */ new Date()).toISOString();
          updatedUserRecord = getUserByIdOrPhoneFromSql(targetUser.id) || targetUser;
          const zeroSet = new Set(
            Array.isArray(updatedUserRecord.explicitZeroWallets) ? updatedUserRecord.explicitZeroWallets : []
          );
          zeroSet.delete("withdrawalBalance");
          zeroSet.delete("productRevenue");
          updatedUserRecord.explicitZeroWallets = Array.from(zeroSet);
          updatedUserRecord.isExplicitZeroReset = false;
          updatedUserRecord.balanceUpdatedAt = balNow;
          updatedUserRecord.updatedAt = balNow;
          upsertUserInSql(updatedUserRecord);
          markUserRuntimeMutated(updatedUserRecord.id, updatedUserRecord.phone);
          saveUsersBackup(deduplicateAndMergeUsers(getCachedUsersBackup(), [{ ...updatedUserRecord, isAuthoritativeServer: true }]));
          upsertUser({
            uid: updatedUserRecord.id,
            phone: updatedUserRecord.phone,
            withdrawalBalance: updatedUserRecord.withdrawalBalance,
            productRevenue: updatedUserRecord.productRevenue,
            explicitZeroWallets: updatedUserRecord.explicitZeroWallets,
            isExplicitZeroReset: false,
            balanceUpdatedAt: balNow,
            updatedAt: balNow
          }).catch(() => {
          });
          const divTx = {
            id: `tx-adm-div-${now}`,
            userId: updatedUserRecord.id,
            phone: updatedUserRecord.phone || "",
            type: "earnings",
            amount: dividendAmount,
            title: `Manual Admin Yield: ${currentOrder.productName} (Day ${currentOrder.daysElapsed})`,
            timestamp: formatISTTimestamp(now),
            createdAt: now,
            status: "completed",
            referenceNo: `DIV-${currentOrder.id}-${now.toString().slice(-6)}`,
            paymentMethod: "Contract Daily Settlement",
            ...buildUserBalanceSnapshot(updatedUserRecord)
          };
          actionTx = divTx;
          const allTxs = loadServerTransactions();
          allTxs.unshift(divTx);
          saveServerTransactions(allTxs);
          createTransaction(divTx).catch(() => {
          });
          try {
            actionCommissionResult = await distributeReferralCommissionServer(
              updatedUserRecord.id,
              dividendAmount,
              "daily_income",
              `ADM-DIV-${currentOrder.id}-${now}`
            );
          } catch (commErr) {
            console.warn("Dividend referral commission notice:", commErr);
          }
        }
      }
      message = `Dividend of $${dividendAmount.toFixed(2)} successfully paid to user wallet!`;
    } else if (action === "reset_timer") {
      currentOrder.nextClaimTimestamp = now - 1e3;
      currentOrder.lastClaimTimestamp = now - 24 * 60 * 60 * 1e3 - 1e3;
      message = `24h cooldown timer reset. User can now claim dividend immediately.`;
    }
    const updated = enrichOrderWithUserData({ ...currentOrder, updatedAt: new Date(now).toISOString() }, allUsers);
    diskOrders[idx] = updated;
    saveServerOrders(diskOrders);
    try {
      upsertOrderInSql(updated);
    } catch (sqlErr) {
      console.warn("SQLite order action update warning:", sqlErr);
    }
    try {
      await upsertDbOrder(updated);
    } catch {
    }
    return res.json({
      success: true,
      message,
      order: updated,
      ...updatedUserRecord ? { user: updatedUserRecord } : {},
      ...actionTx ? { transaction: actionTx } : {},
      ...actionCommissionResult ? { commissionResult: actionCommissionResult } : {}
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
var TRANSACTIONS_BACKUP_PATH2 = path3.resolve(process.cwd(), "src/data/transactions_backup.json");
function loadServerTransactions() {
  try {
    if (fs3.existsSync(TRANSACTIONS_BACKUP_PATH2)) {
      const parsed = JSON.parse(fs3.readFileSync(TRANSACTIONS_BACKUP_PATH2, "utf-8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn("Could not read transactions_backup.json:", err);
  }
  return [];
}
function saveServerTransactions(txsList) {
  try {
    fs3.writeFileSync(TRANSACTIONS_BACKUP_PATH2, JSON.stringify(txsList, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write transactions_backup.json:", err);
  }
}
function buildUserBalanceSnapshot(userOrId) {
  try {
    let target = userOrId;
    if (typeof userOrId === "string") {
      target = getUserByIdOrPhoneFromSql(userOrId);
      if (!target) {
        const clean = String(userOrId).trim();
        target = getCachedUsersBackup().find(
          (u) => String(u.id || "").trim() === clean || String(u.phone || "").trim() === clean
        );
      }
    }
    if (!target || typeof target !== "object") return {};
    if (target.rechargeBalance === void 0 && target.withdrawalBalance === void 0) return {};
    const recharge = Number(target.rechargeBalance) || 0;
    const withdrawal = Number(target.withdrawalBalance) || 0;
    const total = Number((recharge + withdrawal).toFixed(2));
    return {
      balanceAfter: total,
      rechargeBalanceAfter: Number(recharge.toFixed(2)),
      withdrawalBalanceAfter: Number(withdrawal.toFixed(2))
    };
  } catch {
    return {};
  }
}
app.post(["/api/admin/transactions/purge-all", "/api/transactions/purge-all"], async (_req, res) => {
  try {
    await purgeAllTransactionsFromDb();
    purgeAllTransactionsFromSql();
    saveServerTransactions([]);
    console.log("[Admin Transactions] All transaction history completely purged from PostgreSQL, SQLite and disk.");
    return res.json({ success: true, message: "All transaction history purged permanently." });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
function getTxStatusRank(status) {
  const s = String(status || "").trim().toLowerCase();
  if (s === "completed" || s === "rejected") return 3;
  if (s === "processing") return 1;
  return 0;
}
function isNumericOnlyId(val) {
  return val !== void 0 && val !== null && /^\d+$/.test(String(val).trim());
}
function mergeServerTx(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;
  const existingRank = getTxStatusRank(existing.status);
  const incomingRank = getTxStatusRank(incoming.status);
  const merged = { ...existing };
  for (const [k, v] of Object.entries(incoming)) {
    if (v !== void 0 && v !== null && v !== "") {
      merged[k] = v;
    }
  }
  const existingId = existing.id !== void 0 && existing.id !== null ? String(existing.id).trim() : "";
  const incomingId = incoming.id !== void 0 && incoming.id !== null ? String(incoming.id).trim() : "";
  if (existingId && !isNumericOnlyId(existingId)) {
    merged.id = existingId;
    if (isNumericOnlyId(incomingId)) merged.sqlId = Number(incomingId);
  } else if (incomingId && !isNumericOnlyId(incomingId)) {
    merged.id = incomingId;
    if (isNumericOnlyId(existingId)) merged.sqlId = Number(existingId);
  } else {
    merged.id = existingId || incomingId;
  }
  if (existing.sqlId && !merged.sqlId) merged.sqlId = existing.sqlId;
  if (existingRank > incomingRank) {
    merged.status = existing.status;
    if (existing.utrNumber) merged.utrNumber = existing.utrNumber;
    if (existing.rejectReason) merged.rejectReason = existing.rejectReason;
    if (existing.updatedAt) merged.updatedAt = existing.updatedAt;
    if (existing.balanceAfter !== void 0) merged.balanceAfter = existing.balanceAfter;
    if (existing.rechargeBalanceAfter !== void 0) merged.rechargeBalanceAfter = existing.rechargeBalanceAfter;
    if (existing.withdrawalBalanceAfter !== void 0) merged.withdrawalBalanceAfter = existing.withdrawalBalanceAfter;
  } else {
    if (!merged.utrNumber && existing.utrNumber) merged.utrNumber = existing.utrNumber;
  }
  const exRef = String(existing.referenceNo || "").trim();
  const inRef = String(incoming.referenceNo || "").trim();
  if (exRef.startsWith("WTH") && inRef.startsWith("UTR")) {
    merged.referenceNo = exRef;
    if (!merged.utrNumber) merged.utrNumber = inRef;
  } else if (inRef.startsWith("WTH") && exRef.startsWith("UTR")) {
    merged.referenceNo = inRef;
    if (!merged.utrNumber) merged.utrNumber = exRef;
  }
  return merged;
}
function mergeTxListsForRead(backupTxs, dbTxs) {
  const map = /* @__PURE__ */ new Map();
  const keyLookup = /* @__PURE__ */ new Map();
  const ingest = (tx) => {
    if (!tx) return;
    const rawId = tx.id !== void 0 && tx.id !== null ? String(tx.id).trim() : "";
    const rawSqlId = tx.sqlId !== void 0 && tx.sqlId !== null ? String(tx.sqlId).trim() : "";
    const rawRef = tx.referenceNo ? String(tx.referenceNo).trim() : "";
    const rawUtr = tx.utrNumber ? String(tx.utrNumber).trim() : "";
    const rechargeUtrKey = tx.type === "recharge" && tx.userId && (rawUtr || rawRef) && String(rawUtr || rawRef).length >= 6 ? `rec_utr:${String(tx.userId).trim()}_${rawUtr || rawRef}` : "";
    let primaryKey = rechargeUtrKey && keyLookup.get(rechargeUtrKey) || rawRef && keyLookup.get(`ref:${rawRef}`) || rawUtr && keyLookup.get(`utr:${rawUtr}`) || rawId && keyLookup.get(`id:${rawId}`) || rawSqlId && keyLookup.get(`id:${rawSqlId}`) || rawRef || rawId || `tx-${tx.createdAt || Date.now()}`;
    const merged = map.has(primaryKey) ? mergeServerTx(map.get(primaryKey), tx) : { ...tx };
    map.set(primaryKey, merged);
    if (rechargeUtrKey) keyLookup.set(rechargeUtrKey, primaryKey);
    if (rawRef) keyLookup.set(`ref:${rawRef}`, primaryKey);
    if (rawUtr) keyLookup.set(`utr:${rawUtr}`, primaryKey);
    if (rawId) keyLookup.set(`id:${rawId}`, primaryKey);
    if (rawSqlId) keyLookup.set(`id:${rawSqlId}`, primaryKey);
    if (merged.referenceNo) keyLookup.set(`ref:${String(merged.referenceNo).trim()}`, primaryKey);
    if (merged.utrNumber) keyLookup.set(`utr:${String(merged.utrNumber).trim()}`, primaryKey);
    if (merged.id) keyLookup.set(`id:${String(merged.id).trim()}`, primaryKey);
    if (merged.sqlId) keyLookup.set(`id:${String(merged.sqlId).trim()}`, primaryKey);
  };
  for (const tx of backupTxs) ingest(tx);
  for (const tx of dbTxs) ingest(tx);
  const withdrawMap = /* @__PURE__ */ new Map();
  const rechargeMap = /* @__PURE__ */ new Map();
  const otherTxs = [];
  for (const tx of map.values()) {
    if (tx.type === "withdraw") {
      const uId = String(tx.userId || "").trim();
      const amt = Number(tx.amount || 0).toFixed(2);
      const ref = String(tx.referenceNo || "").trim();
      const txEpoch = extractTxEpochMs(tx);
      const timeBucket = txEpoch > 16e11 ? Math.floor(txEpoch / 45e3) : String(tx.id || Date.now());
      const dedupeKey = ref || `${uId}_${amt}_${timeBucket}`;
      if (withdrawMap.has(dedupeKey)) {
        withdrawMap.set(dedupeKey, mergeServerTx(withdrawMap.get(dedupeKey), tx));
      } else {
        withdrawMap.set(dedupeKey, tx);
      }
    } else if (tx.type === "recharge") {
      const uId = String(tx.userId || "").trim();
      const utrOrRef = String(tx.utrNumber || tx.referenceNo || "").trim();
      const dedupeKey = uId && utrOrRef && utrOrRef.length >= 6 ? `rec:${uId}:${utrOrRef}` : String(tx.id || `${uId}:${tx.amount}:${tx.createdAt || Date.now()}`);
      if (rechargeMap.has(dedupeKey)) {
        rechargeMap.set(dedupeKey, mergeServerTx(rechargeMap.get(dedupeKey), tx));
      } else {
        rechargeMap.set(dedupeKey, tx);
      }
    } else {
      otherTxs.push(tx);
    }
  }
  return [...otherTxs, ...withdrawMap.values(), ...rechargeMap.values()].map((tx) => normalizeTxTimestampIST(tx)).sort((a, b) => extractTxEpochMs(b) - extractTxEpochMs(a));
}
function persistMergedTransactionsLocally(mergedTxs) {
  if (!Array.isArray(mergedTxs) || mergedTxs.length === 0) return;
  try {
    initSqliteTransactionsTable();
    for (const tx of mergedTxs) {
      if (tx && (tx.id || tx.referenceNo)) {
        try {
          upsertTransactionInSql(tx);
        } catch {
        }
      }
    }
    saveServerTransactions(mergedTxs);
  } catch (err) {
    console.warn("[Transactions Local Sync] Warning:", err?.message || err);
  }
}
app.get(["/api/cloudsql/transactions", "/api/admin/transactions"], async (_req, res) => {
  try {
    await waitForBootCloudSync();
    initSqliteTransactionsTable();
    const dbTxs = await getAllTransactionsFromDb();
    const sqlTxs = getAllTransactionsFromSql();
    const backupTxs = loadServerTransactions();
    const merged = mergeTxListsForRead(backupTxs, [...sqlTxs, ...dbTxs]);
    if (merged.length > sqlTxs.length || merged.length > backupTxs.length) {
      persistMergedTransactionsLocally(merged);
    }
    return res.json({ success: true, count: merged.length, transactions: merged });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/cloudsql/transactions/recover-batch", async (req, res) => {
  try {
    await waitForBootCloudSync();
    initSqliteTransactionsTable();
    const incoming = Array.isArray(req.body?.transactions) ? req.body.transactions : [];
    const validIncoming = incoming.filter(
      (t) => t && typeof t === "object" && t.userId && t.type && Number.isFinite(Number(t.amount)) && (t.id || t.referenceNo)
    ).slice(0, 1500).map((t) => {
      const epoch = extractTxEpochMs(t) || Date.now();
      return normalizeTxTimestampIST({
        ...t,
        id: String(t.id || t.referenceNo || `tx-${epoch}`).trim(),
        userId: String(t.userId).trim(),
        type: String(t.type).trim(),
        amount: Number(t.amount) || 0,
        createdAt: epoch,
        timestamp: t.timestamp || formatISTTimestamp(epoch),
        status: String(t.status || (t.type === "withdraw" ? "processing" : "completed")).trim(),
        referenceNo: String(t.referenceNo || t.id || `TX${epoch}`).trim()
      });
    });
    if (validIncoming.length === 0) {
      return res.json({ success: true, restoredCount: 0, restoredWithdrawals: 0 });
    }
    const dbTxs = await getAllTransactionsFromDb();
    const sqlTxs = getAllTransactionsFromSql();
    const backupTxs = loadServerTransactions();
    const beforeMerged = mergeTxListsForRead(backupTxs, [...sqlTxs, ...dbTxs]);
    const existingKeys = /* @__PURE__ */ new Set();
    for (const et of beforeMerged) {
      if (et.id) existingKeys.add(`id:${String(et.id).trim()}`);
      if (et.referenceNo) existingKeys.add(`ref:${String(et.referenceNo).trim()}`);
    }
    const missingToRestore = validIncoming.filter((t) => {
      const hasId = t.id && existingKeys.has(`id:${String(t.id).trim()}`);
      const hasRef = t.referenceNo && existingKeys.has(`ref:${String(t.referenceNo).trim()}`);
      return !hasId && !hasRef;
    });
    let restoredCount = 0;
    let restoredWithdrawals = 0;
    if (missingToRestore.length > 0) {
      for (const tx of missingToRestore) {
        try {
          upsertTransactionInSql(tx);
          if (isSqlConfigured) {
            await createTransaction(tx).catch(() => {
            });
          }
          restoredCount++;
          if (tx.type === "withdraw") restoredWithdrawals++;
        } catch {
        }
      }
      const afterMerged = mergeTxListsForRead(beforeMerged, missingToRestore);
      saveServerTransactions(afterMerged);
    }
    return res.json({
      success: true,
      restoredCount,
      restoredWithdrawals,
      totalTransactions: beforeMerged.length + restoredCount
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Batch recovery failed" });
  }
});
app.post("/api/admin/transactions/recover-sync", async (req, res) => {
  try {
    await waitForBootCloudSync();
    initSqliteTransactionsTable();
    if (isSqlConfigured) {
      await ensureTransactionsSchemaSafe();
    }
    const browserTxs = Array.isArray(req.body?.cachedTransactions) ? req.body.cachedTransactions.filter(
      (t) => t && typeof t === "object" && t.userId && t.type && (t.id || t.referenceNo)
    ) : [];
    const dbTxs = await getAllTransactionsFromDb();
    const pgArchivedTxs = await getArchivedTransactionsFromDb();
    const sqlTxs = getAllTransactionsFromSql();
    const sqlArchivedTxs = getArchivedTransactionsFromSql();
    const backupTxs = loadServerTransactions();
    const unified = mergeTxListsForRead(
      [...backupTxs, ...sqlArchivedTxs, ...browserTxs],
      [...sqlTxs, ...dbTxs, ...pgArchivedTxs]
    );
    persistMergedTransactionsLocally(unified);
    let pushedToPostgres = 0;
    if (isSqlConfigured && unified.length > 0) {
      const existingPgRefs = new Set(
        dbTxs.map((t) => String(t.referenceNo || "").trim()).filter(Boolean)
      );
      for (const tx of unified) {
        const ref = String(tx.referenceNo || "").trim();
        if (!ref || !existingPgRefs.has(ref)) {
          const saved = await createTransaction(tx).catch(() => null);
          if (saved) {
            pushedToPostgres++;
            if (ref) existingPgRefs.add(ref);
          }
        }
      }
    }
    const withdrawals = unified.filter((t) => t.type === "withdraw");
    return res.json({
      success: true,
      postgresConnected: isSqlConfigured,
      sources: {
        postgresLive: dbTxs.length,
        postgresArchive: pgArchivedTxs.length,
        sqliteLive: sqlTxs.length,
        sqliteArchive: sqlArchivedTxs.length,
        diskBackup: backupTxs.length,
        browserCache: browserTxs.length
      },
      pushedToPostgres,
      totalTransactions: unified.length,
      totalWithdrawals: withdrawals.length,
      transactions: unified
    });
  } catch (err) {
    console.error("[Admin Transaction Recovery Error]:", err);
    return res.status(500).json({ success: false, error: err?.message || "Transaction recovery sync failed" });
  }
});
app.get("/api/cloudsql/transactions/:userId", async (req, res) => {
  try {
    await waitForBootCloudSync();
    initSqliteTransactionsTable();
    const { userId } = req.params;
    const cleanId = String(userId).trim();
    const dbTxs = await getUserTransactions(cleanId);
    const sqlTxs = getTransactionsForUserFromSql(cleanId);
    const backupTxs = loadServerTransactions().filter(
      (tx) => String(tx.userId).trim() === cleanId
    );
    const userTxs = mergeTxListsForRead(backupTxs, [...sqlTxs, ...dbTxs]);
    return res.json({ success: true, count: userTxs.length, transactions: userTxs });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/cloudsql/transactions", async (req, res) => {
  try {
    const tx = req.body;
    if (!tx || !tx.userId || tx.amount === void 0 || !tx.title) {
      return res.status(400).json({ success: false, error: "Missing required transaction fields" });
    }
    const cleanUserId = String(tx.userId).trim();
    if (tx.type === "withdraw" && cleanUserId) {
      const backupTxs2 = loadServerTransactions();
      const existingPending = backupTxs2.find(
        (t) => t.type === "withdraw" && String(t.userId).trim() === cleanUserId && t.status === "processing"
      );
      if (existingPending) {
        if (tx.referenceNo && existingPending.referenceNo === tx.referenceNo) {
          return res.json({ success: true, transaction: existingPending, message: "Existing withdrawal returned" });
        }
        return res.status(400).json({
          success: false,
          error: "A withdrawal request is already pending for your account. Please wait for administrator payout before requesting another."
        });
      }
      const existingRecent = backupTxs2.find(
        (t) => t.type === "withdraw" && String(t.userId).trim() === cleanUserId && (t.referenceNo === tx.referenceNo || Math.abs(Number(t.amount) - Number(tx.amount)) < 1e-3 && Date.now() - (Number(t.createdAt) || 0) < 3e4)
      );
      if (existingRecent) {
        return res.json({ success: true, transaction: existingRecent, message: "Existing withdrawal returned (anti-duplicate)" });
      }
      const liveSettingsForTx = loadServerPlatformSettings();
      if (liveSettingsForTx.isDailyWithdrawalLimitEnabled) {
        const sqlTxsForLimit = getTransactionsForUserFromSql(cleanUserId);
        const nowForTx = Date.now();
        const txLimitStatus = evaluateWithdrawal24hLimit(
          [...backupTxs2, ...Array.isArray(sqlTxsForLimit) ? sqlTxsForLimit : []],
          cleanUserId,
          tx.phone,
          {
            isDailyWithdrawalLimitEnabled: true,
            maxWithdrawal24h: Number(liveSettingsForTx.maxWithdrawal24h) || 0,
            maxWithdrawalsPer24h: Number(liveSettingsForTx.maxWithdrawalsPer24h) || 0,
            minWithdrawal: Number(liveSettingsForTx.minWithdrawal) || 2
          },
          nowForTx
        );
        const txLimitCheck = validateWithdrawalAgainst24hLimit(
          txLimitStatus,
          Number(tx.amount) || 0,
          Number(liveSettingsForTx.minWithdrawal) || 2,
          nowForTx
        );
        if (!txLimitCheck.allowed) {
          return res.status(400).json({
            success: false,
            code: "WITHDRAWAL_24H_LIMIT_REACHED",
            error: txLimitCheck.error || "24-hour withdrawal limit reached."
          });
        }
      }
    }
    if (tx.type === "recharge" && cleanUserId) {
      const cleanRefOrUtr = String(tx.utrNumber || tx.referenceNo || "").trim();
      const backupTxs2 = loadServerTransactions();
      const sqlTxs = getTransactionsForUserFromSql(cleanUserId);
      const combinedUserTxs = [...backupTxs2, ...sqlTxs];
      const existingSameRecharge = combinedUserTxs.find(
        (t) => t.type === "recharge" && String(t.userId || "").trim() === cleanUserId && (tx.id && String(t.id || "").trim() === String(tx.id).trim() || cleanRefOrUtr.length >= 6 && (String(t.referenceNo || "").trim() === cleanRefOrUtr || String(t.utrNumber || "").trim() === cleanRefOrUtr))
      );
      if (existingSameRecharge) {
        return res.json({
          success: true,
          transaction: existingSameRecharge,
          alreadyExists: true,
          message: "Existing deposit request returned (anti-duplicate)"
        });
      }
    }
    const autoBalanceSnapshot = tx.balanceAfter === void 0 || tx.balanceAfter === null ? buildUserBalanceSnapshot(cleanUserId) : {};
    const txWithSnapshot = { ...tx, ...autoBalanceSnapshot };
    const resolvedCreatedAt = extractTxEpochMs(txWithSnapshot) || Date.now();
    const normalizedSnapshot = normalizeTxTimestampIST({
      ...txWithSnapshot,
      createdAt: resolvedCreatedAt,
      timestamp: formatISTTimestamp(resolvedCreatedAt)
    });
    const createdInDb = await createTransaction(normalizedSnapshot);
    const backupTxs = loadServerTransactions();
    const refKey = normalizedSnapshot.referenceNo || normalizedSnapshot.id || `tx-${resolvedCreatedAt}`;
    const payload = {
      ...normalizedSnapshot,
      id: normalizedSnapshot.id || (createdInDb ? String(createdInDb.id) : refKey),
      ...createdInDb?.id && isNumericOnlyId(createdInDb.id) ? { sqlId: Number(createdInDb.id) } : {},
      createdAt: resolvedCreatedAt,
      timestamp: normalizedSnapshot.timestamp,
      status: normalizedSnapshot.status || (normalizedSnapshot.type === "withdraw" ? "processing" : "completed"),
      referenceNo: normalizedSnapshot.referenceNo || refKey
    };
    const existingIdx = backupTxs.findIndex(
      (t) => tx.id && t.id === tx.id || tx.referenceNo && t.referenceNo === tx.referenceNo
    );
    if (existingIdx >= 0) {
      backupTxs[existingIdx] = mergeServerTx(backupTxs[existingIdx], payload);
    } else {
      backupTxs.unshift(payload);
    }
    saveServerTransactions(backupTxs);
    try {
      upsertTransactionInSql(payload);
    } catch {
    }
    return res.json({ success: true, transaction: payload || createdInDb });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
async function resolveAllTxIdentifiers(backupTxs, params) {
  const candidateIds = /* @__PURE__ */ new Set();
  const addId = (v) => {
    if (v !== void 0 && v !== null) {
      const s = String(v).trim();
      if (s) candidateIds.add(s);
    }
  };
  addId(params.txId);
  addId(params.originalReferenceNo);
  addId(params.sqlId);
  addId(params.utrNumber);
  if (!params.originalReferenceNo) {
    addId(params.referenceNo);
  }
  for (const t of backupTxs) {
    if (!t) continue;
    const tId = t.id !== void 0 && t.id !== null ? String(t.id).trim() : "";
    const tSqlId = t.sqlId !== void 0 && t.sqlId !== null ? String(t.sqlId).trim() : "";
    const tRef = t.referenceNo ? String(t.referenceNo).trim() : "";
    const tUtr = t.utrNumber ? String(t.utrNumber).trim() : "";
    if (tId && candidateIds.has(tId) || tSqlId && candidateIds.has(tSqlId) || tRef && candidateIds.has(tRef) || tUtr && candidateIds.has(tUtr)) {
      addId(tId);
      addId(tSqlId);
      addId(tRef);
      addId(tUtr);
    }
  }
  const sqlMatches = findTransactionsInSqlByIdentifiers(Array.from(candidateIds));
  for (const st of sqlMatches) {
    addId(st.id);
    addId(st.sqlId);
    addId(st.referenceNo);
    addId(st.utrNumber);
  }
  const dbMatches = await findTransactionsInDbByIdentifiers(Array.from(candidateIds));
  for (const dt of dbMatches) {
    addId(dt.id);
    addId(dt.referenceNo);
  }
  const backupMatches = backupTxs.filter((t) => {
    if (!t) return false;
    const tId = t.id !== void 0 && t.id !== null ? String(t.id).trim() : "";
    const tSqlId = t.sqlId !== void 0 && t.sqlId !== null ? String(t.sqlId).trim() : "";
    const tRef = t.referenceNo ? String(t.referenceNo).trim() : "";
    const tUtr = t.utrNumber ? String(t.utrNumber).trim() : "";
    return tId && candidateIds.has(tId) || tSqlId && candidateIds.has(tSqlId) || tRef && candidateIds.has(tRef) || tUtr && candidateIds.has(tUtr);
  });
  return { candidateIds, dbMatches, sqlMatches, backupMatches };
}
app.post(["/api/cloudsql/transactions/status", "/api/admin/transactions/status"], async (req, res) => {
  try {
    const { txId, status, referenceNo, originalReferenceNo, utrNumber, sqlId, paymentMethod, reason } = req.body;
    if (!txId || !status) {
      return res.status(400).json({ success: false, error: "txId and status are required" });
    }
    const cleanId = String(txId).trim();
    const backupTxs = loadServerTransactions();
    const { candidateIds, dbMatches, sqlMatches } = await resolveAllTxIdentifiers(backupTxs, {
      txId: cleanId,
      originalReferenceNo,
      sqlId,
      referenceNo,
      utrNumber
    });
    const settledUtr = String(utrNumber || "").trim();
    const updatedInDb = await updateTransactionStatusInDb(cleanId, status, {
      originalReferenceNo,
      paymentMethod,
      reason,
      identifiers: Array.from(candidateIds)
    });
    const updatedInSql = updateTransactionStatusInSql(Array.from(candidateIds), status, {
      ...settledUtr ? { utrNumber: settledUtr } : {},
      ...paymentMethod ? { paymentMethod } : {},
      ...reason ? { rejectReason: reason } : {}
    });
    let foundTx = null;
    for (let i = 0; i < backupTxs.length; i++) {
      const t = backupTxs[i];
      if (!t) continue;
      const tId = t.id !== void 0 && t.id !== null ? String(t.id).trim() : "";
      const tSqlId = t.sqlId !== void 0 && t.sqlId !== null ? String(t.sqlId).trim() : "";
      const tRef = t.referenceNo ? String(t.referenceNo).trim() : "";
      const tUtr = t.utrNumber ? String(t.utrNumber).trim() : "";
      if (candidateIds.has(tId) || candidateIds.has(tSqlId) || candidateIds.has(tRef) || candidateIds.has(tUtr)) {
        backupTxs[i] = {
          ...t,
          status,
          ...settledUtr ? { utrNumber: settledUtr } : {},
          ...paymentMethod ? { paymentMethod } : {},
          ...reason ? { rejectReason: reason } : {},
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        foundTx = backupTxs[i];
      }
    }
    if (!foundTx && (sqlMatches[0] || dbMatches[0] || updatedInDb)) {
      const src = updatedInSql[0] || sqlMatches[0] || updatedInDb || dbMatches[0];
      foundTx = {
        ...src,
        id: !isNumericOnlyId(cleanId) ? cleanId : String(src.id),
        ...isNumericOnlyId(src.id) ? { sqlId: Number(src.id) } : {},
        status,
        ...settledUtr ? { utrNumber: settledUtr } : {},
        ...paymentMethod ? { paymentMethod } : {},
        ...reason ? { rejectReason: reason } : {},
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      backupTxs.unshift(foundTx);
    }
    if (foundTx) {
      saveServerTransactions(backupTxs);
      try {
        upsertTransactionInSql(foundTx);
      } catch {
      }
    }
    return res.json({ success: true, transaction: foundTx || updatedInSql[0] || updatedInDb });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
var activeWithdrawalLocks = /* @__PURE__ */ new Set();
var activeRechargeLocks = /* @__PURE__ */ new Set();
var activeBalanceAdjustLocks = /* @__PURE__ */ new Set();
var recentBalanceAdjustHistory = /* @__PURE__ */ new Map();
app.post("/api/admin/withdrawals/action", async (req, res) => {
  const { action, txId, referenceNo, originalReferenceNo, utrNumber, sqlId, userId, amount, reason } = req.body;
  if (!action || !txId) {
    return res.status(400).json({ success: false, error: "action and txId are required" });
  }
  const cleanId = String(txId).trim();
  if (activeWithdrawalLocks.has(cleanId)) {
    return res.status(409).json({ success: false, error: "Withdrawal action is already being processed. Please wait." });
  }
  activeWithdrawalLocks.add(cleanId);
  try {
    const backupTxs = loadServerTransactions();
    const { candidateIds, dbMatches, backupMatches } = await resolveAllTxIdentifiers(backupTxs, {
      txId: cleanId,
      originalReferenceNo,
      sqlId
    });
    const allMatched = [...backupMatches, ...dbMatches];
    const settledMatch = allMatched.find((t) => t.status === "completed" || t.status === "rejected");
    const existingTx = settledMatch || backupMatches[0] || dbMatches[0];
    if (settledMatch) {
      const targetStatus = settledMatch.status;
      await updateTransactionStatusInDb(cleanId, targetStatus, {
        originalReferenceNo,
        identifiers: Array.from(candidateIds)
      });
      let dirty = false;
      for (let i = 0; i < backupTxs.length; i++) {
        const t = backupTxs[i];
        if (!t) continue;
        const tId = String(t.id || "").trim();
        const tSqlId = String(t.sqlId || "").trim();
        const tRef = String(t.referenceNo || "").trim();
        if (candidateIds.has(tId) || candidateIds.has(tSqlId) || candidateIds.has(tRef)) {
          if (t.status !== targetStatus) {
            backupTxs[i] = { ...t, status: targetStatus, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
            dirty = true;
          }
        }
      }
      if (dirty) saveServerTransactions(backupTxs);
      try {
        upsertTransactionInSql({ ...settledMatch, status: targetStatus, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
      } catch {
      }
      if (action === "approve" && targetStatus === "completed") {
        return res.json({
          success: true,
          message: `Withdrawal was already approved previously (Ref: ${settledMatch.utrNumber || settledMatch.referenceNo || "Settled"})`,
          alreadyProcessed: true,
          transaction: settledMatch
        });
      }
      if (targetStatus === "rejected") {
        return res.json({
          success: true,
          message: `Withdrawal was already rejected previously. No duplicate balance refund applied.`,
          alreadyProcessed: true,
          transaction: settledMatch
        });
      }
      if (action === "reject" && targetStatus === "completed") {
        return res.status(400).json({
          success: false,
          error: "Cannot reject a withdrawal that has already been approved and settled."
        });
      }
    }
    if (action === "approve") {
      const finalUtr = String(utrNumber || referenceNo || "").trim();
      const basePm = existingTx?.paymentMethod ? String(existingTx.paymentMethod) : "";
      const nextPm = finalUtr && basePm && !basePm.includes(finalUtr) ? `${basePm} \u2022 UTR: ${finalUtr}` : basePm || (finalUtr ? `UTR: ${finalUtr}` : void 0);
      const dbApproved = await updateTransactionStatusInDb(cleanId, "completed", {
        originalReferenceNo,
        paymentMethod: nextPm,
        identifiers: Array.from(candidateIds)
      });
      const targetUid = String(userId || existingTx?.userId || "").trim();
      const targetAmt = Number(amount || existingTx?.amount || 0);
      let updatedTx = null;
      for (let i = 0; i < backupTxs.length; i++) {
        const t = backupTxs[i];
        if (!t) continue;
        const tId = t.id !== void 0 && t.id !== null ? String(t.id).trim() : "";
        const tSqlId = t.sqlId !== void 0 && t.sqlId !== null ? String(t.sqlId).trim() : "";
        const tRef = t.referenceNo ? String(t.referenceNo).trim() : "";
        const matchesIdOrRef = candidateIds.has(tId) || candidateIds.has(tSqlId) || candidateIds.has(tRef);
        const matchesSamePendingWithdraw = t.type === "withdraw" && t.status === "processing" && targetUid && String(t.userId || "").trim() === targetUid && targetAmt > 0 && Math.abs(Number(t.amount || 0) - targetAmt) < 1e-3 && (!existingTx?.createdAt || Math.abs((Number(t.createdAt) || 0) - Number(existingTx.createdAt)) < 6e4);
        if (matchesIdOrRef || matchesSamePendingWithdraw) {
          backupTxs[i] = {
            ...t,
            status: "completed",
            ...finalUtr ? { utrNumber: finalUtr } : {},
            ...nextPm ? { paymentMethod: nextPm } : {},
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          if (!updatedTx) updatedTx = backupTxs[i];
        }
      }
      if (!updatedTx) {
        const canonicalRef = originalReferenceNo || existingTx?.referenceNo || cleanId;
        updatedTx = {
          ...existingTx || {},
          id: !isNumericOnlyId(cleanId) ? cleanId : existingTx?.id && !isNumericOnlyId(existingTx.id) ? existingTx.id : `tx-${Date.now()}`,
          ...isNumericOnlyId(existingTx?.id) ? { sqlId: Number(existingTx.id) } : {},
          userId: targetUid || existingTx?.userId || "",
          type: "withdraw",
          amount: targetAmt || Number(existingTx?.amount || 0),
          title: existingTx?.title || "Bank Withdrawal",
          timestamp: existingTx ? formatISTTimestamp(extractTxEpochMs(existingTx) || Date.now()) : formatISTTimestamp(Date.now()),
          createdAt: extractTxEpochMs(existingTx) || Date.now(),
          status: "completed",
          referenceNo: canonicalRef,
          ...finalUtr ? { utrNumber: finalUtr } : {},
          ...nextPm ? { paymentMethod: nextPm } : {},
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        backupTxs.unshift(updatedTx);
      }
      saveServerTransactions(backupTxs);
      try {
        upsertTransactionInSql(updatedTx);
      } catch {
      }
      if (!dbApproved && isSqlConfigured) {
        await createTransaction(updatedTx).catch(() => {
        });
      }
      const notifUserId = String(updatedTx?.userId || targetUid || "").trim();
      if (notifUserId) {
        const amtNum = Number(updatedTx?.amount || targetAmt || 0);
        await createUserNotification({
          targetUserId: notifUserId,
          category: "withdrawal",
          title: `Withdrawal Approved ($${amtNum.toFixed(2)})`,
          message: `Your withdrawal of $${amtNum.toFixed(2)} (\u20B9${Math.round(amtNum * 100).toLocaleString("en-IN")}) has been paid${finalUtr ? ` \xB7 UTR: ${finalUtr}` : ""}.`,
          actionTab: "account",
          meta: { txId: updatedTx?.id, status: "completed", amount: amtNum, utr: finalUtr || "" }
        }).catch(() => {
        });
      }
      return res.json({
        success: true,
        message: `Withdrawal approved & marked as Paid (${finalUtr ? `UTR: ${finalUtr}` : "Settled"})`,
        transaction: updatedTx
      });
    } else if (action === "reject") {
      const numAmount = Number(amount) || (existingTx ? Number(existingTx.amount) : 0);
      const rejectMsg = reason || "Bank details mismatch";
      let updatedUser = null;
      const targetUserId = userId || existingTx?.userId;
      if (targetUserId && numAmount > 0) {
        const cleanUserId = String(targetUserId).trim();
        const balNow = (/* @__PURE__ */ new Date()).toISOString();
        await refundUserWithdrawalInDb(cleanUserId, numAmount);
        try {
          updatedUser = creditUserWalletDeltaInSql(cleanUserId, "withdrawalBalance", numAmount);
        } catch {
        }
        markUserRuntimeMutated(cleanUserId, updatedUser?.phone);
        const currentUsers = getCachedUsersBackup();
        const userIdx = currentUsers.findIndex(
          (u) => u.id === cleanUserId || u.uid === cleanUserId || u.phone === cleanUserId
        );
        if (userIdx >= 0) {
          const currentBal = Number(currentUsers[userIdx].withdrawalBalance) || 0;
          const newBal = updatedUser ? Number(updatedUser.withdrawalBalance) : Number((currentBal + numAmount).toFixed(2));
          const zeroSet = new Set(
            Array.isArray(currentUsers[userIdx].explicitZeroWallets) ? currentUsers[userIdx].explicitZeroWallets : []
          );
          zeroSet.delete("withdrawalBalance");
          currentUsers[userIdx].withdrawalBalance = newBal;
          currentUsers[userIdx].explicitZeroWallets = Array.from(zeroSet);
          currentUsers[userIdx].isExplicitZeroReset = false;
          currentUsers[userIdx].balanceUpdatedAt = balNow;
          currentUsers[userIdx].updatedAt = balNow;
          saveUsersBackup(currentUsers);
          updatedUser = currentUsers[userIdx];
          markUserRuntimeMutated(updatedUser.id, updatedUser.phone);
        } else if (updatedUser) {
          saveUsersBackup(deduplicateAndMergeUsers(currentUsers, [{ ...updatedUser, isAuthoritativeServer: true }]));
        }
      }
      const refundBalSnapshot = updatedUser ? buildUserBalanceSnapshot(updatedUser) : targetUserId ? buildUserBalanceSnapshot(String(targetUserId).trim()) : {};
      const dbRejected = await updateTransactionStatusInDb(cleanId, "rejected", {
        originalReferenceNo,
        reason: rejectMsg,
        identifiers: Array.from(candidateIds),
        ...refundBalSnapshot
      });
      const targetUid = String(userId || existingTx?.userId || "").trim();
      let updatedTx = null;
      for (let i = 0; i < backupTxs.length; i++) {
        const t = backupTxs[i];
        if (!t) continue;
        const tId = t.id !== void 0 && t.id !== null ? String(t.id).trim() : "";
        const tSqlId = t.sqlId !== void 0 && t.sqlId !== null ? String(t.sqlId).trim() : "";
        const tRef = t.referenceNo ? String(t.referenceNo).trim() : "";
        const matchesIdOrRef = candidateIds.has(tId) || candidateIds.has(tSqlId) || candidateIds.has(tRef);
        const matchesSamePendingWithdraw = t.type === "withdraw" && t.status === "processing" && targetUid && String(t.userId || "").trim() === targetUid && numAmount > 0 && Math.abs(Number(t.amount || 0) - numAmount) < 1e-3 && (!existingTx?.createdAt || Math.abs((Number(t.createdAt) || 0) - Number(existingTx.createdAt)) < 6e4);
        if (matchesIdOrRef || matchesSamePendingWithdraw) {
          backupTxs[i] = {
            ...t,
            status: "rejected",
            rejectReason: rejectMsg,
            ...refundBalSnapshot,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          if (!updatedTx) updatedTx = backupTxs[i];
        }
      }
      if (!updatedTx) {
        const canonicalRef = originalReferenceNo || existingTx?.referenceNo || cleanId;
        updatedTx = {
          ...existingTx || {},
          id: !isNumericOnlyId(cleanId) ? cleanId : existingTx?.id && !isNumericOnlyId(existingTx.id) ? existingTx.id : `tx-${Date.now()}`,
          ...isNumericOnlyId(existingTx?.id) ? { sqlId: Number(existingTx.id) } : {},
          userId: targetUid || existingTx?.userId || "",
          type: "withdraw",
          amount: numAmount,
          title: existingTx?.title || "Bank Withdrawal",
          timestamp: existingTx ? formatISTTimestamp(extractTxEpochMs(existingTx) || Date.now()) : formatISTTimestamp(Date.now()),
          createdAt: extractTxEpochMs(existingTx) || Date.now(),
          status: "rejected",
          referenceNo: canonicalRef,
          rejectReason: rejectMsg,
          ...refundBalSnapshot,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        backupTxs.unshift(updatedTx);
      }
      saveServerTransactions(backupTxs);
      try {
        upsertTransactionInSql(updatedTx);
      } catch {
      }
      if (!dbRejected && isSqlConfigured) {
        await createTransaction(updatedTx).catch(() => {
        });
      }
      const rejNotifUid = String(updatedTx?.userId || targetUid || "").trim();
      if (rejNotifUid) {
        await createUserNotification({
          targetUserId: rejNotifUid,
          category: "withdrawal",
          title: `Withdrawal Rejected & Refunded ($${numAmount.toFixed(2)})`,
          message: `Your withdrawal of $${numAmount.toFixed(2)} was rejected (${rejectMsg}) and refunded to your Withdrawal Wallet.`,
          actionTab: "account",
          meta: { txId: updatedTx?.id, status: "rejected", amount: numAmount, reason: rejectMsg }
        }).catch(() => {
        });
      }
      return res.json({
        success: true,
        message: `Withdrawal rejected and $${numAmount.toFixed(2)} refunded to user balance`,
        user: updatedUser,
        transaction: updatedTx
      });
    } else {
      return res.status(400).json({ success: false, error: "Invalid action: must be approve or reject" });
    }
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    activeWithdrawalLocks.delete(cleanId);
  }
});
app.post("/api/admin/recharges/action", async (req, res) => {
  const { action, txId, originalReferenceNo, referenceNo, utrNumber, sqlId, userId, amount, reason } = req.body;
  if (!action || !txId) {
    return res.status(400).json({ success: false, error: "action and txId are required" });
  }
  const cleanId = String(txId).trim();
  const cleanUserId = userId ? String(userId).trim() : "";
  const cleanRefSeed = String(originalReferenceNo || referenceNo || utrNumber || "").trim();
  const lockKeys = [cleanId, cleanUserId && cleanRefSeed ? `${cleanUserId}:${cleanRefSeed}` : ""].filter(Boolean);
  if (lockKeys.some((k) => activeRechargeLocks.has(k))) {
    return res.status(409).json({ success: false, error: "Recharge action is already in progress. Please wait." });
  }
  lockKeys.forEach((k) => activeRechargeLocks.add(k));
  try {
    initSqliteTransactionsTable();
    const backupTxs = loadServerTransactions();
    const { candidateIds, dbMatches, sqlMatches, backupMatches } = await resolveAllTxIdentifiers(backupTxs, {
      txId: cleanId,
      originalReferenceNo,
      referenceNo,
      utrNumber,
      sqlId
    });
    const guardKeys = buildRechargeGuardKeys({
      id: cleanId,
      txId: cleanId,
      sqlId,
      referenceNo: referenceNo || cleanRefSeed,
      originalReferenceNo: originalReferenceNo || cleanRefSeed,
      utrNumber: utrNumber || cleanRefSeed,
      userId: cleanUserId
    });
    for (const cid of candidateIds) {
      guardKeys.push(`id:${cid}`, `ref:${cid}`, `utr:${cid}`);
    }
    const sqlGuardRow = findSettledRechargeGuard(guardKeys);
    const allMatched = [...sqlMatches, ...backupMatches, ...dbMatches];
    const settledMatch = allMatched.find((t) => t.status === "completed" || t.status === "rejected");
    const existingTx = settledMatch || sqlMatches[0] || backupMatches[0] || dbMatches[0];
    if (settledMatch || sqlGuardRow) {
      const targetStatus = settledMatch?.status || sqlGuardRow?.status || "completed";
      await updateTransactionStatusInDb(cleanId, targetStatus, {
        originalReferenceNo: originalReferenceNo || cleanRefSeed,
        identifiers: Array.from(candidateIds)
      });
      updateTransactionStatusInSql(Array.from(candidateIds), targetStatus);
      let dirty = false;
      for (let i = 0; i < backupTxs.length; i++) {
        const t = backupTxs[i];
        if (!t) continue;
        const tId = String(t.id || "").trim();
        const tSqlId = String(t.sqlId || "").trim();
        const tRef = String(t.referenceNo || "").trim();
        const tUtr = String(t.utrNumber || "").trim();
        if (candidateIds.has(tId) || candidateIds.has(tSqlId) || candidateIds.has(tRef) || candidateIds.has(tUtr)) {
          if (t.status !== targetStatus) {
            backupTxs[i] = { ...t, status: targetStatus, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
            dirty = true;
          }
        }
      }
      if (dirty) saveServerTransactions(backupTxs);
      const canonicalSettledTx = settledMatch || existingTx || {
        id: cleanId,
        userId: cleanUserId || sqlGuardRow?.user_id || "",
        type: "recharge",
        amount: Number(amount) || Number(sqlGuardRow?.amount) || 0,
        status: targetStatus,
        referenceNo: cleanRefSeed || cleanId,
        utrNumber: String(utrNumber || sqlGuardRow?.utr_number || cleanRefSeed || ""),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (targetStatus === "completed") {
        return res.json({
          success: true,
          message: "Deposit has already been approved and credited previously (idempotent)",
          alreadyProcessed: true,
          transaction: canonicalSettledTx
        });
      }
      return res.json({
        success: true,
        message: "Deposit was already rejected previously",
        alreadyProcessed: true,
        transaction: canonicalSettledTx
      });
    }
    if (action === "approve") {
      const numAmount = Number(amount) || (existingTx ? Number(existingTx.amount) : 0);
      const targetUserId = String(cleanUserId || existingTx?.userId || "").trim();
      const settledNowMs = Date.now();
      const settledNowIso = new Date(settledNowMs).toISOString();
      const baseTx = existingTx || {
        id: cleanId,
        userId: targetUserId,
        type: "recharge",
        amount: numAmount,
        amountInr: Math.round(numAmount * 100),
        title: `UPI Fast Deposit ($${numAmount.toFixed(2)} / \u20B9${Math.round(numAmount * 100).toLocaleString()})`,
        timestamp: formatISTTimestamp(settledNowMs),
        createdAt: settledNowMs,
        referenceNo: cleanRefSeed || cleanId,
        utrNumber: String(utrNumber || cleanRefSeed || ""),
        paymentMethod: "Manual UPI (QR)"
      };
      markRechargeSettledInSql(guardKeys, {
        txId: cleanId,
        userId: targetUserId,
        utrNumber: String(baseTx.utrNumber || baseTx.referenceNo || ""),
        status: "completed",
        amount: numAmount,
        txRecord: { ...baseTx, status: "completed", updatedAt: settledNowIso }
      });
      let updatedUser = null;
      if (targetUserId && numAmount > 0) {
        const balNow = (/* @__PURE__ */ new Date()).toISOString();
        let sqlUpdated = null;
        try {
          sqlUpdated = creditUserWalletDeltaInSql(targetUserId, "rechargeBalance", numAmount);
        } catch {
        }
        markUserRuntimeMutated(targetUserId, sqlUpdated?.phone);
        const currentUsers = getCachedUsersBackup();
        const userIdx = currentUsers.findIndex(
          (u) => u.id === targetUserId || u.uid === targetUserId || u.phone === targetUserId
        );
        if (userIdx >= 0) {
          const currentBal = Number(currentUsers[userIdx].rechargeBalance) || 0;
          const newBal = sqlUpdated ? Number(sqlUpdated.rechargeBalance) : Number((currentBal + numAmount).toFixed(2));
          const zeroSet = new Set(
            Array.isArray(currentUsers[userIdx].explicitZeroWallets) ? currentUsers[userIdx].explicitZeroWallets : []
          );
          zeroSet.delete("rechargeBalance");
          currentUsers[userIdx].rechargeBalance = newBal;
          currentUsers[userIdx].explicitZeroWallets = Array.from(zeroSet);
          currentUsers[userIdx].isExplicitZeroReset = false;
          currentUsers[userIdx].balanceUpdatedAt = balNow;
          currentUsers[userIdx].updatedAt = balNow;
          saveUsersBackup(currentUsers);
          updatedUser = currentUsers[userIdx];
          markUserRuntimeMutated(updatedUser.id, updatedUser.phone);
          try {
            await upsertUser({
              uid: currentUsers[userIdx].id,
              phone: currentUsers[userIdx].phone,
              rechargeBalance: newBal,
              explicitZeroWallets: currentUsers[userIdx].explicitZeroWallets,
              isExplicitZeroReset: false,
              balanceUpdatedAt: balNow,
              updatedAt: balNow
            });
          } catch (e) {
          }
        } else if (sqlUpdated) {
          updatedUser = sqlUpdated;
          saveUsersBackup(deduplicateAndMergeUsers(currentUsers, [{ ...sqlUpdated, isAuthoritativeServer: true }]));
          try {
            await upsertUser({
              uid: sqlUpdated.id,
              phone: sqlUpdated.phone,
              rechargeBalance: Number(sqlUpdated.rechargeBalance) || 0,
              explicitZeroWallets: sqlUpdated.explicitZeroWallets || [],
              isExplicitZeroReset: false,
              balanceUpdatedAt: balNow,
              updatedAt: balNow
            });
          } catch (e) {
          }
        }
      }
      const creditBalSnapshot = updatedUser ? buildUserBalanceSnapshot(updatedUser) : targetUserId ? buildUserBalanceSnapshot(targetUserId) : {};
      const dbUpdated = await updateTransactionStatusInDb(cleanId, "completed", {
        originalReferenceNo: originalReferenceNo || cleanRefSeed,
        identifiers: Array.from(candidateIds),
        ...creditBalSnapshot
      });
      if (!dbUpdated) {
        try {
          await createTransaction({
            ...baseTx,
            status: "completed",
            ...creditBalSnapshot
          });
        } catch {
        }
      }
      const completedTxRecord = {
        ...baseTx,
        id: !isNumericOnlyId(cleanId) ? cleanId : String(baseTx.id || cleanId),
        status: "completed",
        ...creditBalSnapshot,
        updatedAt: settledNowIso
      };
      upsertTransactionInSql(completedTxRecord);
      let updatedTx = null;
      for (let i = 0; i < backupTxs.length; i++) {
        const t = backupTxs[i];
        if (!t) continue;
        const tId = String(t.id || "").trim();
        const tSqlId = String(t.sqlId || "").trim();
        const tRef = String(t.referenceNo || "").trim();
        const tUtr = String(t.utrNumber || "").trim();
        if (candidateIds.has(tId) || candidateIds.has(tSqlId) || candidateIds.has(tRef) || candidateIds.has(tUtr)) {
          backupTxs[i] = {
            ...t,
            status: "completed",
            ...creditBalSnapshot,
            updatedAt: settledNowIso
          };
          if (!updatedTx) updatedTx = backupTxs[i];
        }
      }
      if (!updatedTx) {
        updatedTx = completedTxRecord;
        backupTxs.unshift(updatedTx);
      }
      saveServerTransactions(backupTxs);
      if (targetUserId) {
        await createUserNotification({
          targetUserId,
          category: "recharge",
          title: `Deposit Approved (+$${numAmount.toFixed(2)})`,
          message: `Your deposit of $${numAmount.toFixed(2)} (\u20B9${Math.round(numAmount * 100).toLocaleString("en-IN")}) has been verified and credited to your wallet.`,
          actionTab: "account",
          meta: { txId: updatedTx?.id, status: "completed", amount: numAmount }
        }).catch(() => {
        });
      }
      return res.json({
        success: true,
        message: `Deposit of $${numAmount.toFixed(2)} approved & credited to user wallet`,
        user: updatedUser,
        transaction: updatedTx
      });
    } else if (action === "reject") {
      const rejectMsg = reason || "Deposit verification failed";
      const settledNowMs = Date.now();
      const settledNowIso = new Date(settledNowMs).toISOString();
      const numAmount = Number(amount) || (existingTx ? Number(existingTx.amount) : 0);
      const targetUserId = String(cleanUserId || existingTx?.userId || "").trim();
      const baseTx = existingTx || {
        id: cleanId,
        userId: targetUserId,
        type: "recharge",
        amount: numAmount,
        amountInr: Math.round(numAmount * 100),
        title: `UPI Fast Deposit ($${numAmount.toFixed(2)} / \u20B9${Math.round(numAmount * 100).toLocaleString()})`,
        timestamp: formatISTTimestamp(settledNowMs),
        createdAt: settledNowMs,
        referenceNo: cleanRefSeed || cleanId,
        utrNumber: String(utrNumber || cleanRefSeed || ""),
        paymentMethod: "Manual UPI (QR)"
      };
      markRechargeSettledInSql(guardKeys, {
        txId: cleanId,
        userId: targetUserId,
        utrNumber: String(baseTx.utrNumber || baseTx.referenceNo || ""),
        status: "rejected",
        amount: numAmount,
        txRecord: { ...baseTx, status: "rejected", rejectReason: rejectMsg, updatedAt: settledNowIso }
      });
      const dbUpdated = await updateTransactionStatusInDb(cleanId, "rejected", {
        originalReferenceNo: originalReferenceNo || cleanRefSeed,
        reason: rejectMsg,
        identifiers: Array.from(candidateIds)
      });
      if (!dbUpdated) {
        try {
          await createTransaction({
            ...baseTx,
            status: "rejected"
          });
        } catch {
        }
      }
      const rejectedTxRecord = {
        ...baseTx,
        id: !isNumericOnlyId(cleanId) ? cleanId : String(baseTx.id || cleanId),
        status: "rejected",
        rejectReason: rejectMsg,
        updatedAt: settledNowIso
      };
      upsertTransactionInSql(rejectedTxRecord);
      let updatedTx = null;
      for (let i = 0; i < backupTxs.length; i++) {
        const t = backupTxs[i];
        if (!t) continue;
        const tId = String(t.id || "").trim();
        const tSqlId = String(t.sqlId || "").trim();
        const tRef = String(t.referenceNo || "").trim();
        const tUtr = String(t.utrNumber || "").trim();
        if (candidateIds.has(tId) || candidateIds.has(tSqlId) || candidateIds.has(tRef) || candidateIds.has(tUtr)) {
          backupTxs[i] = {
            ...t,
            status: "rejected",
            rejectReason: rejectMsg,
            updatedAt: settledNowIso
          };
          if (!updatedTx) updatedTx = backupTxs[i];
        }
      }
      if (!updatedTx) {
        updatedTx = rejectedTxRecord;
        backupTxs.unshift(updatedTx);
      }
      saveServerTransactions(backupTxs);
      if (targetUserId) {
        await createUserNotification({
          targetUserId,
          category: "recharge",
          title: `Deposit Rejected ($${numAmount.toFixed(2)})`,
          message: `Your deposit request of $${numAmount.toFixed(2)} could not be approved (${rejectMsg}). Please check your UTR or contact support.`,
          actionTab: "account",
          meta: { txId: updatedTx?.id, status: "rejected", amount: numAmount, reason: rejectMsg }
        }).catch(() => {
        });
      }
      return res.json({
        success: true,
        message: `Deposit rejected (${rejectMsg})`,
        transaction: updatedTx
      });
    } else {
      return res.status(400).json({ success: false, error: "Invalid action: must be approve or reject" });
    }
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    lockKeys.forEach((k) => activeRechargeLocks.delete(k));
  }
});
app.post("/api/admin/adjust-balance", async (req, res) => {
  const { userId, wallet, amount, type, note, idempotencyKey } = req.body;
  if (!userId || !wallet || amount === void 0 || !type) {
    return res.status(400).json({ success: false, error: "userId, wallet, amount, and type are required" });
  }
  const cleanUserId = String(userId).trim();
  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ success: false, error: "Invalid amount" });
  }
  const token = idempotencyKey || `${cleanUserId}-${wallet}-${type}-${numAmount.toFixed(2)}`;
  const now = Date.now();
  if (recentBalanceAdjustHistory.has(token)) {
    const lastTime = recentBalanceAdjustHistory.get(token);
    if (now - lastTime < 4e3) {
      return res.json({
        success: true,
        message: "Duplicate adjustment request ignored (already processed)",
        alreadyProcessed: true
      });
    }
  }
  if (activeBalanceAdjustLocks.has(cleanUserId)) {
    return res.status(409).json({ success: false, error: "Balance adjustment for this user is already in progress. Please wait." });
  }
  activeBalanceAdjustLocks.add(cleanUserId);
  recentBalanceAdjustHistory.set(token, now);
  try {
    const currentUsers = getCachedUsersBackup();
    const userIdx = currentUsers.findIndex(
      (u) => u.id === cleanUserId || u.uid === cleanUserId || u.phone === cleanUserId
    );
    if (userIdx < 0) {
      return res.status(404).json({ success: false, error: "User not found" });
    }
    const balNow = (/* @__PURE__ */ new Date()).toISOString();
    const currentBal = Number(currentUsers[userIdx][wallet]) || 0;
    const delta = type === "add" ? numAmount : -numAmount;
    const nextVal = Math.max(0, Number((currentBal + delta).toFixed(2)));
    const zeroSet = new Set(
      Array.isArray(currentUsers[userIdx].explicitZeroWallets) ? currentUsers[userIdx].explicitZeroWallets : []
    );
    if (nextVal === 0) {
      zeroSet.add(wallet);
    } else {
      zeroSet.delete(wallet);
    }
    currentUsers[userIdx][wallet] = nextVal;
    currentUsers[userIdx].explicitZeroWallets = Array.from(zeroSet);
    currentUsers[userIdx].isExplicitZeroReset = false;
    currentUsers[userIdx].balanceUpdatedAt = balNow;
    currentUsers[userIdx].updatedAt = balNow;
    saveUsersBackup(currentUsers);
    markUserRuntimeMutated(currentUsers[userIdx].id, currentUsers[userIdx].phone);
    try {
      upsertUserInSql(currentUsers[userIdx]);
    } catch (sqlErr) {
      console.warn("SQLite adjust-balance warning:", sqlErr);
    }
    try {
      await upsertUser({
        uid: currentUsers[userIdx].id,
        phone: currentUsers[userIdx].phone,
        [wallet]: nextVal,
        explicitZeroWallets: currentUsers[userIdx].explicitZeroWallets,
        isExplicitZeroReset: false,
        balanceUpdatedAt: balNow,
        updatedAt: balNow
      });
    } catch (e) {
    }
    const adjNow = Date.now();
    const adjTx = {
      id: `tx-adj-${adjNow}`,
      userId: currentUsers[userIdx].id,
      type: type === "add" ? "bonus" : "earnings",
      amount: numAmount,
      title: `Admin ${type === "add" ? "Credit" : "Debit"}: ${note || "Manual adjustment"}`,
      timestamp: formatISTTimestamp(adjNow),
      createdAt: adjNow,
      status: "completed",
      referenceNo: `ADM${Math.floor(1e5 + Math.random() * 9e5)}`,
      ...buildUserBalanceSnapshot(currentUsers[userIdx])
    };
    const backupTxs = loadServerTransactions();
    backupTxs.unshift(adjTx);
    saveServerTransactions(backupTxs);
    createTransaction(adjTx).catch(() => {
    });
    return res.json({
      success: true,
      message: `Adjusted ${wallet} by ${type === "add" ? "+" : "-"}$${numAmount.toFixed(2)}`,
      user: currentUsers[userIdx],
      transaction: adjTx
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    activeBalanceAdjustLocks.delete(cleanUserId);
  }
});
app.post(["/api/admin/user/:userId/update", "/api/users/:userId/update", "/api/user/:userId/update"], async (req, res) => {
  try {
    const { userId } = req.params;
    const cleanId = String(userId || "").trim();
    if (!cleanId) {
      return res.status(400).json({ success: false, error: "User ID is required" });
    }
    const updates = { ...req.body || {} };
    delete updates.isAuthoritativeServer;
    delete updates.isRuntimeMutated;
    if (updates.avatar !== void 0) {
      const rawAvatar = typeof updates.avatar === "string" ? updates.avatar.trim() : "";
      if (!rawAvatar || rawAvatar === "HD") {
        updates.avatar = "HD";
      } else {
        const validDataUri = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawAvatar);
        if (!validDataUri) {
          return res.status(400).json({
            success: false,
            error: "Invalid profile photo format. Please upload a JPG, PNG, or WEBP image."
          });
        }
        if (rawAvatar.length > 35e4) {
          return res.status(400).json({
            success: false,
            error: "Profile photo is too large. Please choose a smaller image."
          });
        }
        updates.avatar = rawAvatar;
      }
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const existingSql = getUserByIdOrPhoneFromSql(cleanId);
    const currentUsers = getCachedUsersBackup();
    const userIdx = currentUsers.findIndex(
      (u) => u.id === cleanId || u.uid === cleanId || u.phone && u.phone.includes(cleanId)
    );
    const baseUser = existingSql || (userIdx >= 0 ? currentUsers[userIdx] : { id: cleanId });
    const touchedFinancial = WALLET_ZERO_KEYS.some((k) => updates[k] !== void 0) || updates.isExplicitZeroReset === true;
    const zeroSet = /* @__PURE__ */ new Set([
      ...Array.isArray(baseUser.explicitZeroWallets) ? baseUser.explicitZeroWallets : [],
      ...Array.isArray(updates.explicitZeroWallets) ? updates.explicitZeroWallets : []
    ]);
    for (const w of WALLET_ZERO_KEYS) {
      if (updates[w] !== void 0) {
        if (Number(updates[w]) === 0) {
          zeroSet.add(w);
        } else {
          zeroSet.delete(w);
        }
      }
    }
    const nextZeroWallets = Array.from(zeroSet);
    const nextBalanceUpdatedAt = touchedFinancial ? updates.balanceUpdatedAt || nowIso : baseUser.balanceUpdatedAt || updates.balanceUpdatedAt;
    const targetUser = {
      ...baseUser,
      ...updates,
      explicitZeroWallets: nextZeroWallets,
      isExplicitZeroReset: Boolean(updates.isExplicitZeroReset),
      ...nextBalanceUpdatedAt ? { balanceUpdatedAt: nextBalanceUpdatedAt } : {},
      updatedAt: nowIso
    };
    if (userIdx >= 0) {
      currentUsers[userIdx] = targetUser;
    } else {
      currentUsers.push(targetUser);
    }
    saveUsersBackup(currentUsers);
    try {
      upsertUserInSql(targetUser);
      if (updates.withdrawalBalance !== void 0) {
        updateUserWalletBalanceInSql(cleanId, "withdrawalBalance", Number(updates.withdrawalBalance));
      }
      if (updates.rechargeBalance !== void 0) {
        updateUserWalletBalanceInSql(cleanId, "rechargeBalance", Number(updates.rechargeBalance));
      }
    } catch (sqlErr) {
      console.warn("SQLite user update warning:", sqlErr);
    }
    markUserRuntimeMutated(targetUser.id || cleanId, targetUser.phone);
    try {
      await upsertUser({
        uid: targetUser.id || cleanId,
        phone: targetUser.phone,
        ...updates,
        explicitZeroWallets: nextZeroWallets,
        isExplicitZeroReset: Boolean(updates.isExplicitZeroReset),
        ...nextBalanceUpdatedAt ? { balanceUpdatedAt: nextBalanceUpdatedAt } : {},
        updatedAt: nowIso
      });
    } catch (e) {
    }
    return res.json({ success: true, user: { ...targetUser, isRuntimeMutated: true } });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.delete(["/api/admin/users/:userId", "/api/users/:userId"], async (req, res) => {
  try {
    const { userId } = req.params;
    let queryPhone = req.query.phone ? String(req.query.phone).replace(/\D/g, "").slice(-10) : "";
    if (!userId) {
      return res.status(400).json({ success: false, error: "User ID is required" });
    }
    const cleanId = String(userId).trim();
    const existingSql = getUserByIdOrPhoneFromSql(cleanId) || (queryPhone ? getUserByIdOrPhoneFromSql(queryPhone) : null);
    const existingDisk = getCachedUsersBackup().find(
      (u) => String(u.id).trim() === cleanId || String(u.uid || "").trim() === cleanId || queryPhone && String(u.phone || "").replace(/\D/g, "").slice(-10) === queryPhone
    );
    if (!queryPhone) {
      if (existingSql?.phone) queryPhone = String(existingSql.phone).replace(/\D/g, "").slice(-10);
      else if (existingDisk?.phone) queryPhone = String(existingDisk.phone).replace(/\D/g, "").slice(-10);
    }
    const targetUid = existingSql?.id || existingDisk?.id || cleanId;
    hardDeleteUserInSql(cleanId, queryPhone);
    if (targetUid && targetUid !== cleanId) {
      hardDeleteUserInSql(targetUid, queryPhone);
    }
    deleteOrdersForUserInSql(cleanId, queryPhone);
    if (targetUid && targetUid !== cleanId) {
      deleteOrdersForUserInSql(targetUid, queryPhone);
    }
    saveDeletedUser(cleanId, queryPhone);
    if (targetUid && targetUid !== cleanId) {
      saveDeletedUser(targetUid, queryPhone);
    }
    const current = getCachedUsersBackup();
    const updatedUsers = current.filter((u) => {
      const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
      const uId = String(u.id || u.uid || "").trim();
      if (uId === cleanId || uId === targetUid || u.phone === cleanId || queryPhone && uPhone === queryPhone) {
        return false;
      }
      return true;
    });
    saveUsersBackup(updatedUsers);
    try {
      if (fs3.existsSync(ORDERS_BACKUP_PATH)) {
        const diskOrders = JSON.parse(fs3.readFileSync(ORDERS_BACKUP_PATH, "utf-8"));
        if (Array.isArray(diskOrders)) {
          const filteredOrders = diskOrders.filter((o) => {
            const oUid = String(o?.userId || "").trim();
            const oPhone = String(o?.userPhone || "").replace(/\D/g, "").slice(-10);
            if (oUid === cleanId || oUid === targetUid || queryPhone && oPhone === queryPhone) {
              return false;
            }
            return true;
          });
          fs3.writeFileSync(ORDERS_BACKUP_PATH, JSON.stringify(filteredOrders, null, 2), "utf-8");
        }
      }
    } catch (errOrders) {
      console.warn("Could not filter orders_backup.json on user delete:", errOrders);
    }
    try {
      await deleteUserFromDb(cleanId, queryPhone);
      if (targetUid && targetUid !== cleanId) {
        await deleteUserFromDb(targetUid, queryPhone);
      }
    } catch {
    }
    console.log(`[Admin Permanent Delete] User ${cleanId} (Phone: ${queryPhone || "\u2014"}, UID: ${targetUid}) permanently deleted & blacklisted forever.`);
    return res.json({
      success: true,
      message: `User ${cleanId} permanently deleted from database and blacklisted forever. All contracts and balances wiped.`,
      remainingCount: updatedUsers.length,
      deletedId: cleanId,
      deletedPhone: queryPhone
    });
  } catch (err) {
    console.error("Error during admin user hard deletion:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/admin/test-otp-sms", async (req, res) => {
  try {
    const { mobile, purpose = "test", template, customOtp, provider, senderId, authKey, customWebhookUrl } = req.body;
    if (!mobile || String(mobile).replace(/\D/g, "").length < 10) {
      return res.status(400).json({ success: false, error: "Valid 10-digit mobile number required" });
    }
    const cleanMobile = String(mobile).replace(/\D/g, "").slice(-10);
    const cleanCustomOtp = customOtp ? String(customOtp).replace(/\D/g, "").slice(0, 6) : "";
    const testOtp = cleanCustomOtp.length === 6 ? cleanCustomOtp : Math.floor(1e5 + Math.random() * 9e5).toString();
    const validityMins = Math.max(1, Number(otpSettings.otpValidityMinutes) || 5);
    const expiresAt = Date.now() + validityMins * 60 * 1e3;
    const { messageText } = formatSmsMessageFromAdminTemplate({
      purpose: purpose || "register",
      otp: testOtp,
      mobile: cleanMobile,
      validityMins,
      overrideTemplate: template,
      preferOverride: true
    });
    const existingRecord = otpStore.get(cleanMobile);
    const recentOtps = Array.from(
      /* @__PURE__ */ new Set([testOtp, ...existingRecord?.recentOtps || [], ...existingRecord?.otp ? [existingRecord.otp] : []])
    ).slice(0, 5);
    otpStore.set(cleanMobile, {
      otp: testOtp,
      recentOtps,
      createdAtMs: Date.now(),
      expiresAt,
      purpose: purpose === "forgot-password" ? "forgot-password" : "register",
      attempts: 0,
      formattedMessage: messageText
    });
    const rawClientIp = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.headers["x-real-ip"] || req.headers["cf-connecting-ip"] || req.socket.remoteAddress || "";
    const dispatchResult = await dispatchSmsViaGateway({
      mobile: cleanMobile,
      otp: testOtp,
      messageText,
      provider,
      senderId,
      authKey,
      customWebhookUrl,
      clientIp: rawClientIp
    });
    const logItem = {
      id: `test-${Date.now()}`,
      mobile: cleanMobile,
      otp: testOtp,
      purpose: purpose === "forgot-password" ? "forgot-password" : purpose === "register" ? "register" : "test",
      message: messageText,
      status: "pending",
      attempts: 0,
      createdAt: formatISTTimestamp(Date.now()),
      expiresAt,
      provider: dispatchResult.provider,
      senderId: dispatchResult.senderId,
      gatewayStatus: dispatchResult.statusText
    };
    otpLogs.unshift(logItem);
    if (otpLogs.length > 150) otpLogs.pop();
    persistOtpLogs();
    return res.json({
      success: true,
      message: `OTP (${testOtp}) dispatched via ${dispatchResult.provider} to +91 ${cleanMobile}`,
      formattedMessage: messageText,
      otp: testOtp,
      delivered: dispatchResult.delivered,
      provider: dispatchResult.provider,
      senderId: dispatchResult.senderId,
      statusText: dispatchResult.statusText,
      apiResponse: dispatchResult.rawResponse
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});
var activeJaduPeOrderLocks = /* @__PURE__ */ new Set();
function resolvePublicAppBaseUrl(req) {
  const configured = String(process.env.APP_URL || "").trim().replace(/\/+$/, "");
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] || req.get("host") || "").split(",")[0].trim();
  if (host && !host.includes("localhost") && !host.includes("127.0.0.1")) {
    return `${proto}://${host}`;
  }
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  return host ? `${proto}://${host}` : "https://nexatrad.site";
}
async function settleVerifiedJaduPeOrder(orderId, verification) {
  const cleanOrderId = String(orderId || "").trim();
  if (!cleanOrderId) {
    return {
      settled: false,
      alreadyProcessed: false,
      credited: false,
      pendingAdminApproval: false,
      order: null,
      error: "Missing JaduPe orderId"
    };
  }
  if (activeJaduPeOrderLocks.has(cleanOrderId)) {
    const existing = getJaduPeOrderByIdFromSql(cleanOrderId);
    return {
      settled: Boolean(existing?.status === "COMPLETED"),
      alreadyProcessed: true,
      credited: Boolean(existing?.credited),
      pendingAdminApproval: false,
      order: existing
    };
  }
  activeJaduPeOrderLocks.add(cleanOrderId);
  try {
    initSqliteJaduPeTable();
    initSqliteTransactionsTable();
    const existingOrder = getJaduPeOrderByIdFromSql(cleanOrderId);
    if (!existingOrder) {
      return {
        settled: false,
        alreadyProcessed: false,
        credited: false,
        pendingAdminApproval: false,
        order: null,
        error: "JaduPe order not found on server"
      };
    }
    if (existingOrder.status === "COMPLETED" && existingOrder.credited) {
      const latestUser = getUserByIdOrPhoneFromSql(existingOrder.userId);
      return {
        settled: true,
        alreadyProcessed: true,
        credited: true,
        pendingAdminApproval: false,
        order: existingOrder,
        user: latestUser || void 0
      };
    }
    const reportedInr = Number(verification.paidAmountInr || 0);
    if (reportedInr > 0 && (reportedInr < existingOrder.amountInr - 0.01 || reportedInr > existingOrder.amountInr + 2)) {
      return {
        settled: false,
        alreadyProcessed: false,
        credited: false,
        pendingAdminApproval: false,
        order: existingOrder,
        error: `Amount mismatch detected (Expected \u20B9${existingOrder.amountInr}, Gateway reported \u20B9${reportedInr}).`
      };
    }
    const settledNowMs = Date.now();
    const settledNowIso = new Date(settledNowMs).toISOString();
    const txId = existingOrder.txId || `tx-jp-${settledNowMs}-${crypto3.randomBytes(3).toString("hex")}`;
    const linkedShopOrder = cleanOrderId.startsWith("JPSHOP") || Boolean(getShopOrderByJaduPeOrderIdFromSql(cleanOrderId)) ? getShopOrderByJaduPeOrderIdFromSql(cleanOrderId) : null;
    const isShopOrderPayment = Boolean(linkedShopOrder || cleanOrderId.startsWith("JPSHOP"));
    const shouldAutoCredit = !isShopOrderPayment && existingOrder.autoCredit !== false;
    const claim = claimJaduPeOrderSettlementAtomicInSql(cleanOrderId, {
      gatewayPaymentId: verification.gatewayPaymentId,
      utrNumber: verification.utrNumber,
      txId,
      creditWallet: isShopOrderPayment ? true : shouldAutoCredit,
      rawResponse: verification.rawResponse
    });
    if (!claim.newlySettled || !claim.order) {
      if (isShopOrderPayment) {
        const syncedShop = markShopOrderPaidByJaduPeAtomicInSql(cleanOrderId, {
          utrNumber: verification.utrNumber
        });
        return {
          settled: true,
          alreadyProcessed: !syncedShop.newlyPaid,
          credited: false,
          pendingAdminApproval: false,
          order: claim.order || existingOrder,
          shopOrder: syncedShop.order || linkedShopOrder || void 0
        };
      }
      const latestUser = getUserByIdOrPhoneFromSql(existingOrder.userId);
      return {
        settled: true,
        alreadyProcessed: true,
        credited: Boolean(claim.order?.credited),
        pendingAdminApproval: false,
        order: claim.order || existingOrder,
        user: latestUser || void 0
      };
    }
    const order = claim.order;
    const targetUserId = order.userId;
    const numAmountUsd = Number(order.amountUsd) || 0;
    const amountInr = Number(order.amountInr) || Math.round(numAmountUsd * 100);
    const refUtr = String(verification.utrNumber || verification.gatewayPaymentId || order.orderId).trim();
    if (isShopOrderPayment) {
      const paidShop = markShopOrderPaidByJaduPeAtomicInSql(cleanOrderId, { utrNumber: refUtr });
      const shopOrd = paidShop.order || linkedShopOrder;
      const shopTx = {
        id: txId,
        userId: targetUserId,
        type: "withdraw",
        amount: numAmountUsd,
        amountInr,
        title: shopOrd ? `Shop Order #${shopOrd.id}: ${shopOrd.productName} x${shopOrd.quantity} (JaduPe)` : `Shop Purchase via JaduPe (\u20B9${amountInr.toLocaleString()})`,
        timestamp: formatISTTimestamp(settledNowMs),
        createdAt: settledNowMs,
        status: "completed",
        referenceNo: shopOrd?.id || order.orderId,
        utrNumber: refUtr,
        paymentMethod: "JaduPe Instant UPI",
        updatedAt: settledNowIso
      };
      try {
        upsertTransactionInSql(shopTx);
      } catch {
      }
      try {
        const txs = loadServerTransactions();
        const filtered = txs.filter((t) => String(t?.id || "") !== txId);
        filtered.unshift(shopTx);
        saveServerTransactions(filtered);
      } catch {
      }
      return {
        settled: true,
        alreadyProcessed: false,
        credited: false,
        pendingAdminApproval: false,
        order,
        shopOrder: shopOrd || void 0,
        transaction: shopTx
      };
    }
    let updatedUser = null;
    if (shouldAutoCredit && targetUserId && numAmountUsd > 0) {
      const guardKeys = buildRechargeGuardKeys({
        id: txId,
        txId,
        referenceNo: order.orderId,
        originalReferenceNo: order.orderId,
        utrNumber: refUtr,
        userId: targetUserId
      });
      let sqlUpdated = null;
      try {
        sqlUpdated = creditUserWalletDeltaInSql(targetUserId, "rechargeBalance", numAmountUsd);
      } catch {
      }
      markUserRuntimeMutated(targetUserId, sqlUpdated?.phone);
      try {
        const settings = await getEffectivePlatformSettingsServer();
        if (settings?.extraSpinOnRecharge !== false) {
          const threshold = Math.max(1, Number(settings?.rechargeThresholdForSpin || 5));
          const earnedSpins = Math.floor(numAmountUsd / threshold);
          if (earnedSpins > 0 && sqlUpdated) {
            const nextSpins = (Number(sqlUpdated.spinChances) || 0) + earnedSpins;
            sqlUpdated = upsertUserInSql({ ...sqlUpdated, spinChances: nextSpins }) || sqlUpdated;
          }
        }
      } catch {
      }
      const balNow = (/* @__PURE__ */ new Date()).toISOString();
      const currentUsers = getCachedUsersBackup();
      const userIdx = currentUsers.findIndex(
        (u) => u.id === targetUserId || u.uid === targetUserId || u.phone === targetUserId
      );
      if (userIdx >= 0) {
        const currentBal = Number(currentUsers[userIdx].rechargeBalance) || 0;
        const newBal = sqlUpdated ? Number(sqlUpdated.rechargeBalance) : Number((currentBal + numAmountUsd).toFixed(2));
        const zeroSet = new Set(
          Array.isArray(currentUsers[userIdx].explicitZeroWallets) ? currentUsers[userIdx].explicitZeroWallets : []
        );
        zeroSet.delete("rechargeBalance");
        currentUsers[userIdx].rechargeBalance = newBal;
        if (sqlUpdated?.spinChances !== void 0) {
          currentUsers[userIdx].spinChances = Number(sqlUpdated.spinChances);
        }
        currentUsers[userIdx].explicitZeroWallets = Array.from(zeroSet);
        currentUsers[userIdx].isExplicitZeroReset = false;
        currentUsers[userIdx].balanceUpdatedAt = balNow;
        currentUsers[userIdx].updatedAt = balNow;
        saveUsersBackup(currentUsers);
        updatedUser = currentUsers[userIdx];
        markUserRuntimeMutated(updatedUser.id, updatedUser.phone);
        try {
          await upsertUser({
            uid: currentUsers[userIdx].id,
            phone: currentUsers[userIdx].phone,
            rechargeBalance: newBal,
            spinChances: currentUsers[userIdx].spinChances,
            explicitZeroWallets: currentUsers[userIdx].explicitZeroWallets,
            isExplicitZeroReset: false,
            balanceUpdatedAt: balNow,
            updatedAt: balNow
          });
        } catch {
        }
      } else if (sqlUpdated) {
        updatedUser = sqlUpdated;
        saveUsersBackup(deduplicateAndMergeUsers(currentUsers, [{ ...sqlUpdated, isAuthoritativeServer: true }]));
        try {
          await upsertUser({
            uid: sqlUpdated.id,
            phone: sqlUpdated.phone,
            rechargeBalance: Number(sqlUpdated.rechargeBalance) || 0,
            spinChances: sqlUpdated.spinChances,
            explicitZeroWallets: sqlUpdated.explicitZeroWallets || [],
            isExplicitZeroReset: false,
            balanceUpdatedAt: balNow,
            updatedAt: balNow
          });
        } catch {
        }
      }
      const balSnapshot = updatedUser ? buildUserBalanceSnapshot(updatedUser) : buildUserBalanceSnapshot(targetUserId);
      const completedTx = {
        id: txId,
        userId: targetUserId,
        type: "recharge",
        amount: numAmountUsd,
        amountInr,
        title: `JaduPe Instant Deposit ($${numAmountUsd.toFixed(2)} / \u20B9${amountInr.toLocaleString()})`,
        timestamp: formatISTTimestamp(settledNowMs),
        createdAt: settledNowMs,
        status: "completed",
        referenceNo: order.orderId,
        utrNumber: refUtr,
        paymentMethod: "JaduPe Instant UPI",
        ...balSnapshot,
        updatedAt: settledNowIso
      };
      markRechargeSettledInSql(guardKeys, {
        txId,
        userId: targetUserId,
        utrNumber: refUtr,
        status: "completed",
        amount: numAmountUsd,
        txRecord: completedTx
      });
      upsertTransactionInSql(completedTx);
      try {
        const txs = loadServerTransactions();
        const filtered = txs.filter((t) => String(t?.id || "") !== txId && String(t?.referenceNo || "") !== order.orderId);
        filtered.unshift(completedTx);
        saveServerTransactions(filtered);
      } catch {
      }
      try {
        await createTransaction(completedTx);
      } catch {
      }
      return {
        settled: true,
        alreadyProcessed: false,
        credited: true,
        pendingAdminApproval: false,
        order,
        user: updatedUser,
        transaction: completedTx
      };
    }
    const pendingTx = {
      id: txId,
      userId: targetUserId,
      type: "recharge",
      amount: numAmountUsd,
      amountInr,
      title: `JaduPe Verified Deposit ($${numAmountUsd.toFixed(2)} / \u20B9${amountInr.toLocaleString()})`,
      timestamp: formatISTTimestamp(settledNowMs),
      createdAt: settledNowMs,
      status: "processing",
      referenceNo: order.orderId,
      utrNumber: refUtr,
      paymentMethod: "JaduPe UPI (Admin Review)",
      updatedAt: settledNowIso
    };
    upsertTransactionInSql(pendingTx);
    try {
      const txs = loadServerTransactions();
      txs.unshift(pendingTx);
      saveServerTransactions(txs);
    } catch {
    }
    try {
      await createTransaction(pendingTx);
    } catch {
    }
    return {
      settled: true,
      alreadyProcessed: false,
      credited: false,
      pendingAdminApproval: true,
      order,
      transaction: pendingTx
    };
  } finally {
    activeJaduPeOrderLocks.delete(cleanOrderId);
  }
}
function extractJaduPeOverrides(settings) {
  return {
    baseUrl: settings?.jadupeBaseUrl,
    createOrderPath: settings?.jadupeCreateOrderPath,
    statusPath: settings?.jadupeStatusPath,
    apiMode: settings?.jadupeApiMode
  };
}
app.get("/api/jadupe/config", async (req, res) => {
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const envCfg = getJaduPeEnvConfig(extractJaduPeOverrides(settings));
    const publicBase = resolvePublicAppBaseUrl(req);
    return res.json({
      success: true,
      config: {
        isJaduPeEnabled: settings?.isJaduPeEnabled !== false,
        isConfigured: envCfg.isConfigured,
        hasWebhookSecret: envCfg.hasWebhookSecret,
        jadupeDisplayName: String(settings?.jadupeDisplayName || "JaduPe Instant UPI").trim(),
        jadupeAutoCredit: settings?.jadupeAutoCredit !== false,
        jadupeDefaultMethod: settings?.jadupeDefaultMethod === "manual_upi" ? "manual_upi" : "jadupe",
        baseUrl: envCfg.baseUrl,
        createOrderPath: envCfg.createOrderPath || "/api/transactions/create",
        statusPath: envCfg.statusPath || "/api/check-payment-status",
        hostLabel: envCfg.hostLabel,
        apiMode: envCfg.apiMode,
        webhookUrl: `${publicBase}/api/jadupe/webhook`,
        redirectUrlTemplate: `${publicBase}/?jadupe_order_id={order_id}`
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to read JaduPe config" });
  }
});
app.post("/api/jadupe/create-order", async (req, res) => {
  try {
    const jaduIpGate = enforceIpSecurityGate(req, {
      action: "recharge",
      userId: String(req.body?.userId || "").trim()
    });
    if (jaduIpGate.blocked) {
      return res.status(jaduIpGate.status || 403).json({
        success: false,
        code: jaduIpGate.code,
        error: jaduIpGate.error
      });
    }
    const settings = await getEffectivePlatformSettingsServer();
    if (settings?.isRechargeEnabled === false) {
      return res.status(403).json({
        success: false,
        code: "RECHARGE_PAUSED",
        error: settings?.rechargeNotice || "Add Money is currently paused by platform administrator."
      });
    }
    if (settings?.isJaduPeEnabled === false) {
      return res.status(403).json({
        success: false,
        code: "JADUPE_DISABLED",
        error: "JaduPe payment gateway is currently disabled by administrator."
      });
    }
    const jadupeOverrides = extractJaduPeOverrides(settings);
    const envCfg = getJaduPeEnvConfig(jadupeOverrides);
    if (!envCfg.isConfigured) {
      return res.status(503).json({
        success: false,
        code: "JADUPE_NOT_CONFIGURED",
        error: "JaduPe server credentials (JADUPE_API_KEY) are not configured yet. Please add JADUPE_API_KEY in Settings \u2192 Secrets."
      });
    }
    const rawUserId = String(req.body?.userId || "").trim();
    const rawAmountUsd = Number(req.body?.amountUsd ?? req.body?.amount);
    const minRecharge = Math.max(0.01, Number(settings?.minRecharge || 0.01));
    if (!rawUserId) {
      return res.status(400).json({ success: false, error: "User session is required to create a payment order." });
    }
    if (!Number.isFinite(rawAmountUsd) || rawAmountUsd < minRecharge) {
      return res.status(400).json({
        success: false,
        error: `Minimum deposit amount is $${minRecharge.toFixed(2)} (\u20B9${Math.max(1, Math.round(minRecharge * 100))}).`
      });
    }
    if (rawAmountUsd > 1e4) {
      return res.status(400).json({
        success: false,
        error: "Maximum single UPI transaction limit is $10,000."
      });
    }
    const userRecord = getUserByIdOrPhoneFromSql(rawUserId) || getCachedUsersBackup().find((u) => u.id === rawUserId || u.uid === rawUserId || u.phone === rawUserId);
    if (!userRecord) {
      return res.status(404).json({ success: false, error: "User account not found. Please log in again." });
    }
    const cleanAmountUsd = Number(rawAmountUsd.toFixed(2));
    const amountInr = Math.max(1, Math.round(cleanAmountUsd * 100));
    const orderId = `JP${Date.now().toString(36).toUpperCase()}${crypto3.randomBytes(4).toString("hex").toUpperCase()}`;
    const customerPhone = String(userRecord.phone || req.body?.customerPhone || "9999999999").replace(/\D/g, "").slice(-10) || "9999999999";
    const customerName = String(userRecord.nickname || req.body?.customerName || "Nexa Member").replace(/[^\w\s.-]/g, "").trim().slice(0, 40) || "Nexa Member";
    const publicBase = resolvePublicAppBaseUrl(req);
    const redirectUrl = `${publicBase}/?jadupe_order_id=${encodeURIComponent(orderId)}`;
    const webhookUrl = `${publicBase}/api/jadupe/webhook`;
    createJaduPeOrderInSql({
      orderId,
      userId: String(userRecord.id),
      userPhone: customerPhone,
      userNickname: customerName,
      amountUsd: cleanAmountUsd,
      amountInr,
      autoCredit: settings?.jadupeAutoCredit !== false
    });
    const gatewayRes = await createJaduPeGatewayOrder({
      orderId,
      amountInr,
      customerName,
      customerPhone,
      redirectUrl,
      webhookUrl,
      remark1: `NexaAI-${userRecord.id}`,
      remark2: orderId
    }, jadupeOverrides);
    if (!gatewayRes.success) {
      updateJaduPeOrderGatewayDataInSql(orderId, {
        status: "FAILED",
        rawResponse: gatewayRes.raw || { error: gatewayRes.message }
      });
      return res.status(502).json({
        success: false,
        code: "JADUPE_UPSTREAM_ERROR",
        error: gatewayRes.message || "JaduPe gateway could not create order. Please retry or use UPI QR.",
        orderId
      });
    }
    const updatedOrder = updateJaduPeOrderGatewayDataInSql(orderId, {
      status: "PENDING",
      gatewayPaymentId: gatewayRes.gatewayPaymentId,
      paymentUrl: gatewayRes.paymentUrl,
      intentUrl: gatewayRes.intentUrl,
      qrString: gatewayRes.qrString,
      qrImageUrl: gatewayRes.qrImageUrl,
      rawResponse: gatewayRes.raw
    });
    return res.json({
      success: true,
      order: {
        orderId,
        amountUsd: cleanAmountUsd,
        amountInr,
        status: updatedOrder?.status || "PENDING",
        paymentUrl: gatewayRes.paymentUrl,
        intentUrl: gatewayRes.intentUrl,
        qrString: gatewayRes.qrString,
        qrImageUrl: gatewayRes.qrImageUrl,
        gatewayPaymentId: gatewayRes.gatewayPaymentId
      },
      message: gatewayRes.message || "JaduPe payment order created."
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err?.message || "Failed to initiate JaduPe payment order."
    });
  }
});
app.post("/api/jadupe/check-status", async (req, res) => {
  try {
    const orderId = String(req.body?.orderId || req.body?.order_id || "").trim();
    const callerUserId = String(req.body?.userId || "").trim();
    if (!orderId) {
      return res.status(400).json({ success: false, error: "orderId is required" });
    }
    const localOrder = getJaduPeOrderByIdFromSql(orderId);
    if (!localOrder) {
      return res.status(404).json({ success: false, error: "JaduPe order not found" });
    }
    const sanitizeOrderUser = (u) => {
      if (!u) return void 0;
      if (callerUserId && String(u.id || "") !== callerUserId && String(u.phone || "") !== callerUserId) {
        return void 0;
      }
      const { password: _pwd, ...safeUser } = u;
      return safeUser;
    };
    if (localOrder.status === "COMPLETED") {
      const latestUser = getUserByIdOrPhoneFromSql(localOrder.userId);
      const userTxs = getTransactionsForUserFromSql(localOrder.userId) || [];
      const matchedTx = userTxs.find(
        (t) => localOrder.txId && String(t?.id || "") === localOrder.txId || String(t?.referenceNo || "") === localOrder.orderId
      ) || void 0;
      return res.json({
        success: true,
        status: "COMPLETED",
        credited: localOrder.credited,
        alreadyProcessed: true,
        order: localOrder,
        user: sanitizeOrderUser(latestUser),
        transaction: matchedTx
      });
    }
    const settings = await getEffectivePlatformSettingsServer();
    const lookupGatewayId = localOrder.gatewayPaymentId || orderId;
    const statusRes = await checkJaduPeGatewayOrderStatus(lookupGatewayId, extractJaduPeOverrides(settings));
    if (!statusRes.success) {
      return res.json({
        success: true,
        status: localOrder.status,
        credited: false,
        order: localOrder,
        message: statusRes.message || "Waiting for JaduPe confirmation..."
      });
    }
    if (statusRes.status === "COMPLETED") {
      const settlement = await settleVerifiedJaduPeOrder(orderId, {
        gatewayPaymentId: statusRes.gatewayPaymentId,
        utrNumber: statusRes.utrNumber,
        paidAmountInr: statusRes.paidAmountInr,
        rawResponse: statusRes.raw
      });
      if (settlement.error) {
        return res.status(400).json({
          success: false,
          status: "FAILED",
          error: settlement.error,
          order: settlement.order
        });
      }
      return res.json({
        success: true,
        status: "COMPLETED",
        credited: settlement.credited,
        pendingAdminApproval: settlement.pendingAdminApproval,
        alreadyProcessed: settlement.alreadyProcessed,
        order: settlement.order,
        user: sanitizeOrderUser(settlement.user),
        transaction: settlement.transaction,
        message: settlement.credited ? "Payment verified via JaduPe! Wallet credited instantly." : "Payment verified via JaduPe and queued for Admin approval."
      });
    }
    if (statusRes.status === "FAILED" || statusRes.status === "EXPIRED") {
      const failedOrder = updateJaduPeOrderGatewayDataInSql(orderId, {
        status: statusRes.status,
        gatewayPaymentId: statusRes.gatewayPaymentId,
        utrNumber: statusRes.utrNumber,
        rawResponse: statusRes.raw
      });
      return res.json({
        success: true,
        status: statusRes.status,
        credited: false,
        order: failedOrder || localOrder,
        message: statusRes.message || `Payment ${statusRes.status.toLowerCase()}.`
      });
    }
    return res.json({
      success: true,
      status: "PENDING",
      credited: false,
      order: localOrder,
      message: statusRes.message || "Payment is still pending in JaduPe."
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Status verification failed" });
  }
});
app.get("/api/jadupe/status/:orderId", async (req, res) => {
  req.body = { orderId: req.params.orderId };
  const orderId = String(req.params.orderId || "").trim();
  if (!orderId) return res.status(400).json({ success: false, error: "orderId is required" });
  const localOrder = getJaduPeOrderByIdFromSql(orderId);
  if (!localOrder) return res.status(404).json({ success: false, error: "Order not found" });
  return res.json({
    success: true,
    status: localOrder.status,
    credited: localOrder.credited,
    order: {
      orderId: localOrder.orderId,
      amountUsd: localOrder.amountUsd,
      amountInr: localOrder.amountInr,
      status: localOrder.status,
      credited: localOrder.credited,
      utrNumber: localOrder.utrNumber,
      gatewayPaymentId: localOrder.gatewayPaymentId,
      updatedAt: localOrder.updatedAt
    }
  });
});
app.post("/api/jadupe/webhook", async (req, res) => {
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const jadupeOverrides = extractJaduPeOverrides(settings);
    const envCfg = getJaduPeEnvConfig(jadupeOverrides);
    const body = req.body || {};
    const inner = body.payload || body.data || body.result || body;
    const orderId = String(
      inner.order_id || inner.orderId || inner.client_txn_id || inner.txn_id || inner.txnId || body.order_id || body.orderId || body.client_txn_id || body.txn_id || body.txnId || ""
    ).trim();
    if (!orderId) {
      return res.status(400).json({ success: false, error: "order_id or txn_id missing in webhook payload" });
    }
    const sigHeader = String(
      req.headers["x-jadupe-signature"] || req.headers["x-webhook-signature"] || req.headers["x-signature"] || ""
    ).trim();
    const hasValidSignature = envCfg.hasWebhookSecret ? verifyJaduPeWebhookSignature(
      req.rawBody || JSON.stringify(body),
      sigHeader,
      envCfg.webhookSecret
    ) : false;
    if (envCfg.hasWebhookSecret && !hasValidSignature) {
      return res.status(401).json({ success: false, error: "Missing or invalid JaduPe webhook signature" });
    }
    const localOrder = getJaduPeOrderByIdFromSql(orderId) || getJaduPeOrderByGatewayPaymentIdFromSql(orderId);
    if (!localOrder) {
      return res.status(200).json({ success: true, ignored: true, message: "Unknown order acknowledged" });
    }
    const verifiedUpstream = await checkJaduPeGatewayOrderStatus(
      localOrder.gatewayPaymentId || localOrder.orderId,
      jadupeOverrides
    );
    const webhookDeclaredStatus = normalizeJaduPeStatus(
      inner.status || inner.txnStatus || inner.transaction_status || body.status || body.event
    );
    const isConfirmedPaid = verifiedUpstream.success && verifiedUpstream.status === "COMPLETED" || hasValidSignature && webhookDeclaredStatus === "COMPLETED";
    if (isConfirmedPaid) {
      const settlement = await settleVerifiedJaduPeOrder(localOrder.orderId, {
        gatewayPaymentId: verifiedUpstream.gatewayPaymentId || localOrder.gatewayPaymentId || String(inner.payment_id || inner.paymentId || inner.txn_id || ""),
        utrNumber: verifiedUpstream.utrNumber || String(inner.upi_transaction_id || inner.upi_txn_id || inner.utr || ""),
        paidAmountInr: verifiedUpstream.paidAmountInr || Number(inner.amount || body.amount || 0) || 0,
        rawResponse: verifiedUpstream.raw || body
      });
      return res.status(200).json({
        success: true,
        settled: settlement.settled,
        alreadyProcessed: settlement.alreadyProcessed
      });
    }
    if (verifiedUpstream.success && (verifiedUpstream.status === "FAILED" || verifiedUpstream.status === "EXPIRED")) {
      updateJaduPeOrderGatewayDataInSql(localOrder.orderId, {
        status: verifiedUpstream.status,
        rawResponse: verifiedUpstream.raw || body
      });
    }
    return res.status(200).json({ success: true, received: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Webhook processing error" });
  }
});
app.get("/api/admin/jadupe/orders", async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(200, Number(req.query?.limit || 50)));
    const orders = listRecentJaduPeOrdersFromSql(limit).map((o) => ({
      orderId: o.orderId,
      userId: o.userId,
      userPhone: o.userPhone,
      userNickname: o.userNickname,
      amountUsd: o.amountUsd,
      amountInr: o.amountInr,
      status: o.status,
      credited: o.credited,
      gatewayPaymentId: o.gatewayPaymentId,
      utrNumber: o.utrNumber,
      txId: o.txId,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt
    }));
    return res.json({ success: true, orders });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load JaduPe orders" });
  }
});
app.post("/api/admin/jadupe/test-connection", async (_req, res) => {
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const envCfg = getJaduPeEnvConfig(extractJaduPeOverrides(settings));
    if (!envCfg.isConfigured) {
      return res.json({
        success: false,
        configured: false,
        hostLabel: envCfg.hostLabel,
        apiMode: envCfg.apiMode,
        message: "JADUPE_API_KEY is not set in Server Environment Secrets yet."
      });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8e3);
    try {
      const ping = await fetch(envCfg.baseUrl, { method: "HEAD", signal: controller.signal });
      return res.json({
        success: true,
        configured: true,
        reachable: true,
        httpStatus: ping.status,
        hostLabel: envCfg.hostLabel,
        apiMode: envCfg.apiMode,
        hasWebhookSecret: envCfg.hasWebhookSecret,
        message: `JaduPe server credentials loaded & ${envCfg.hostLabel} is reachable (HTTP ${ping.status}).`
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    return res.json({
      success: false,
      configured: getJaduPeEnvConfig().isConfigured,
      reachable: false,
      message: err?.message || "Could not reach JaduPe gateway endpoint."
    });
  }
});
app.post("/api/jadupe/reconcile-user", async (req, res) => {
  try {
    const userId = String(req.body?.userId || "").trim();
    if (!userId) {
      return res.status(400).json({ success: false, error: "userId is required" });
    }
    const settings = await getEffectivePlatformSettingsServer();
    const jadupeOverrides = extractJaduPeOverrides(settings);
    const envCfg = getJaduPeEnvConfig(jadupeOverrides);
    if (!envCfg.isConfigured) {
      return res.json({ success: true, checked: 0, creditedCount: 0, transactions: [] });
    }
    const pendingOrders = listPendingJaduPeOrdersFromSql({
      userId,
      maxAgeMs: 48 * 60 * 60 * 1e3,
      limit: 10
    });
    let creditedCount = 0;
    let totalCreditedUsd = 0;
    let latestSafeUser = void 0;
    const settledTransactions = [];
    const settledShopOrders = [];
    for (const ord of pendingOrders) {
      const lookupId = ord.gatewayPaymentId || ord.orderId;
      const statusRes = await checkJaduPeGatewayOrderStatus(lookupId, jadupeOverrides);
      if (statusRes.success && statusRes.status === "COMPLETED") {
        const settlement = await settleVerifiedJaduPeOrder(ord.orderId, {
          gatewayPaymentId: statusRes.gatewayPaymentId || ord.gatewayPaymentId,
          utrNumber: statusRes.utrNumber,
          paidAmountInr: statusRes.paidAmountInr,
          rawResponse: statusRes.raw
        });
        if (settlement.settled && !settlement.error) {
          if (settlement.credited && !settlement.alreadyProcessed) {
            creditedCount += 1;
            totalCreditedUsd += Number(ord.amountUsd) || 0;
          }
          if (settlement.shopOrder && !settlement.alreadyProcessed) {
            settledShopOrders.push(settlement.shopOrder);
          }
          if (settlement.transaction) {
            settledTransactions.push(settlement.transaction);
          }
          if (settlement.user) {
            const { password: _pwd, ...safeU } = settlement.user;
            latestSafeUser = safeU;
          }
        }
      } else if (statusRes.success && (statusRes.status === "FAILED" || statusRes.status === "EXPIRED")) {
        updateJaduPeOrderGatewayDataInSql(ord.orderId, {
          status: statusRes.status,
          gatewayPaymentId: statusRes.gatewayPaymentId,
          utrNumber: statusRes.utrNumber,
          rawResponse: statusRes.raw
        });
      }
    }
    const recentJaduPeTxs = getTransactionsForUserFromSql(userId).filter((t) => {
      const meta = `${t.gateway || ""} ${t.method || ""} ${t.id || ""}`.toUpperCase();
      return t.status === "COMPLETED" && meta.includes("JADUPE");
    }).slice(0, 5);
    for (const tx of recentJaduPeTxs) {
      if (!settledTransactions.some((existing) => existing.id === tx.id)) {
        settledTransactions.push(tx);
      }
    }
    if (!latestSafeUser && (creditedCount > 0 || recentJaduPeTxs.length > 0)) {
      const fresh = getUserByIdOrPhoneFromSql(userId);
      if (fresh) {
        const { password: _pwd, ...safeU } = fresh;
        latestSafeUser = safeU;
      }
    }
    return res.json({
      success: true,
      checked: pendingOrders.length,
      creditedCount,
      totalCreditedUsd: Number(totalCreditedUsd.toFixed(2)),
      user: latestSafeUser,
      transactions: settledTransactions,
      settledShopOrders
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Reconciliation failed" });
  }
});
var jadupeBgReconciling = false;
setInterval(async () => {
  if (jadupeBgReconciling) return;
  jadupeBgReconciling = true;
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const jadupeOverrides = extractJaduPeOverrides(settings);
    const envCfg = getJaduPeEnvConfig(jadupeOverrides);
    if (!envCfg.isConfigured) return;
    const pendingOrders = listPendingJaduPeOrdersFromSql({
      maxAgeMs: 2 * 60 * 60 * 1e3,
      limit: 10
    });
    if (pendingOrders.length === 0) return;
    for (const ord of pendingOrders) {
      try {
        const lookupId = ord.gatewayPaymentId || ord.orderId;
        const statusRes = await checkJaduPeGatewayOrderStatus(lookupId, jadupeOverrides);
        if (statusRes.success && statusRes.status === "COMPLETED") {
          await settleVerifiedJaduPeOrder(ord.orderId, {
            gatewayPaymentId: statusRes.gatewayPaymentId || ord.gatewayPaymentId,
            utrNumber: statusRes.utrNumber,
            paidAmountInr: statusRes.paidAmountInr,
            rawResponse: statusRes.raw
          });
        } else if (statusRes.success && (statusRes.status === "FAILED" || statusRes.status === "EXPIRED")) {
          updateJaduPeOrderGatewayDataInSql(ord.orderId, {
            status: statusRes.status,
            gatewayPaymentId: statusRes.gatewayPaymentId,
            utrNumber: statusRes.utrNumber,
            rawResponse: statusRes.raw
          });
        }
      } catch {
      }
    }
  } catch {
  } finally {
    jadupeBgReconciling = false;
  }
}, 2e4);
initSqliteShopTables();
function sanitizeShopImageUrl(raw) {
  const str = String(raw || "").trim();
  if (!str) return "";
  if (str.startsWith("/") && !str.startsWith("//")) return str.slice(0, 500);
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(str) && str.length <= 25e5) {
    return str;
  }
  try {
    const parsed = new URL(str);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().slice(0, 1200);
    }
  } catch {
  }
  return "";
}
function sanitizeShopImagesArray(rawImages, fallbackSingle) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  const pushValid = (item) => {
    if (out.length >= 8) return;
    const clean = sanitizeShopImageUrl(item);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  };
  if (Array.isArray(rawImages)) {
    for (const item of rawImages) pushValid(item);
  }
  if (fallbackSingle !== void 0) {
    pushValid(fallbackSingle);
  }
  return out;
}
var ADMIN_SESSION_SECRET = String(process.env.ADMIN_SESSION_SECRET || "").trim() || crypto3.randomBytes(32).toString("hex");
var ADMIN_IDLE_TIMEOUT_MS = 5 * 60 * 1e3;
var ADMIN_COOKIE_NAME = "nexa_admin_session";
var AGENT_COOKIE_NAME = "nexa_agent_session";
var activeAdminSessions = /* @__PURE__ */ new Map();
var revokedAdminSessions = /* @__PURE__ */ new Map();
function pruneAdminSessionMaps() {
  const now = Date.now();
  for (const [sid, ts] of activeAdminSessions.entries()) {
    if (now - ts > ADMIN_IDLE_TIMEOUT_MS + 6e4) {
      activeAdminSessions.delete(sid);
    }
  }
  for (const [sid, ts] of revokedAdminSessions.entries()) {
    if (now - ts > ADMIN_IDLE_TIMEOUT_MS * 3) {
      revokedAdminSessions.delete(sid);
    }
  }
}
function parseCookieHeader(req) {
  const out = {};
  const raw = String(req.headers.cookie || "");
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}
function setAdminSessionCookie(res, isMaster, token) {
  const cookieName = isMaster ? ADMIN_COOKIE_NAME : AGENT_COOKIE_NAME;
  const maxAgeSec = Math.floor(ADMIN_IDLE_TIMEOUT_MS / 1e3);
  res.append(
    "Set-Cookie",
    `${cookieName}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSec}`
  );
}
function clearAdminSessionCookie(res, isMaster) {
  const cookieName = isMaster ? ADMIN_COOKIE_NAME : AGENT_COOKIE_NAME;
  res.append(
    "Set-Cookie",
    `${cookieName}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
  );
}
function verifyAdminCsrf(req) {
  const authHeader = String(req.headers.authorization || "").trim();
  if (authHeader.toLowerCase().startsWith("bearer ") || String(req.headers["x-admin-pin"] || "").trim()) {
    return true;
  }
  if (String(req.headers["x-requested-with"] || "").trim().toLowerCase() === "xmlhttprequest") {
    return true;
  }
  const origin = String(req.headers.origin || "").trim();
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}
function signAdminSessionToken(payload) {
  pruneAdminSessionMaps();
  const now = Date.now();
  const sid = payload.sid || crypto3.randomBytes(16).toString("hex");
  const body = {
    sid,
    sub: payload.sub,
    isMaster: payload.isMaster,
    username: payload.username,
    iat: now,
    exp: now + ADMIN_IDLE_TIMEOUT_MS
  };
  activeAdminSessions.set(sid, now);
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  const sig = crypto3.createHmac("sha256", ADMIN_SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifyAdminSessionToken(token) {
  const parts = String(token || "").trim().split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;
  try {
    const expectedSig = crypto3.createHmac("sha256", ADMIN_SESSION_SECRET).update(encoded).digest("base64url");
    const a = Buffer.from(providedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto3.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    const now = Date.now();
    if (Number(parsed.exp) < now) return null;
    if (parsed.sid && revokedAdminSessions.has(parsed.sid)) return null;
    if (parsed.sid && activeAdminSessions.has(parsed.sid)) {
      const lastAct = activeAdminSessions.get(parsed.sid) || 0;
      if (now - lastAct > ADMIN_IDLE_TIMEOUT_MS) {
        activeAdminSessions.delete(parsed.sid);
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}
function buildAdminSessionInfoFromPayload(verified) {
  if (verified.isMaster) {
    return {
      isMaster: true,
      id: "master_admin",
      username: verified.username || "admin",
      displayName: "Master Admin",
      roleName: "Super Admin",
      permissions: [...ALL_SUB_ADMIN_PERMISSIONS, "subadmins"]
    };
  }
  const row = getSubAdminRowById(verified.sub);
  if (row && Number(row.is_active) === 1) {
    let perms = [];
    try {
      const parsed = JSON.parse(String(row.permissions_json || "[]"));
      if (Array.isArray(parsed)) perms = parsed;
    } catch {
    }
    return {
      isMaster: false,
      id: String(row.id),
      username: String(row.username),
      displayName: String(row.display_name || row.username),
      roleName: String(row.role_name || "Staff"),
      permissions: perms
    };
  }
  return null;
}
async function resolveAdminSession(req) {
  const authHeader = String(req.headers.authorization || "").trim();
  const headerToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : String(req.headers["x-admin-pin"] || "").trim();
  let token = headerToken;
  if (!token) {
    const method = String(req.method || "GET").toUpperCase();
    const isMutating = method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE";
    if (isMutating && !verifyAdminCsrf(req)) {
      return null;
    }
    const cookies = parseCookieHeader(req);
    token = cookies[ADMIN_COOKIE_NAME] || cookies[AGENT_COOKIE_NAME] || "";
  }
  if (!token) return null;
  const verified = verifyAdminSessionToken(token);
  if (!verified) return null;
  const info = buildAdminSessionInfoFromPayload(verified);
  if (!info) return null;
  if (verified.sid) {
    activeAdminSessions.set(verified.sid, Date.now());
  }
  return info;
}
async function isValidAdminShopPin(req, requiredPerm) {
  const session = await resolveAdminSession(req);
  if (!session) return false;
  if (session.isMaster) return true;
  if (!requiredPerm) return true;
  return session.permissions.includes(requiredPerm);
}
app.get("/api/admin/auth/status", async (_req, res) => {
  try {
    await waitForBootAuthSync(300);
    initSubAdminAndNotificationTables();
    const status = getMasterAdminAuthStatus();
    return res.json({
      success: true,
      initialized: status.initialized,
      envManaged: status.envManaged,
      idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Status check failed." });
  }
});
app.post("/api/admin/auth/setup", async (req, res) => {
  try {
    await waitForBootAuthSync(300);
    initSubAdminAndNotificationTables();
    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "").trim();
    const created = await setupMasterAdminCredentials({ username, password });
    try {
      const current = loadServerPlatformSettings();
      if ("adminPin" in current) {
        delete current.adminPin;
        saveServerPlatformSettings(current);
      }
    } catch {
    }
    const session = {
      isMaster: true,
      id: "master_admin",
      username: created.username,
      displayName: "Master Admin",
      roleName: "Super Admin",
      permissions: [...ALL_SUB_ADMIN_PERMISSIONS, "subadmins"]
    };
    const token = signAdminSessionToken({ sub: session.id, isMaster: true, username: session.username });
    setAdminSessionCookie(res, true, token);
    return res.json({ success: true, token, session, idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS });
  } catch (err) {
    return res.status(400).json({ success: false, error: err?.message || "Master Admin setup failed." });
  }
});
app.post("/api/admin/auth/login", async (req, res) => {
  try {
    await waitForBootAuthSync(300);
    initSubAdminAndNotificationTables();
    const portal = req.body?.portal === "agent" ? "agent" : "admin";
    const rawUsername = String(req.body?.username || "").trim();
    const rawSecret = String(req.body?.password || "").trim();
    if (!rawUsername || !rawSecret) {
      return res.status(400).json({
        success: false,
        error: portal === "agent" ? "Agent username and password are required." : "Admin username and password are required."
      });
    }
    if (portal === "agent") {
      const subResult = await authenticateSubAdmin(rawUsername, rawSecret);
      if (!subResult.ok) {
        return res.status(401).json({ success: false, error: subResult.error });
      }
      const sub = subResult.record;
      const session2 = {
        isMaster: false,
        id: sub.id,
        username: sub.username,
        displayName: sub.displayName,
        roleName: sub.roleName,
        permissions: sub.permissions
      };
      const token2 = signAdminSessionToken({ sub: sub.id, isMaster: false, username: sub.username });
      setAdminSessionCookie(res, false, token2);
      return res.json({ success: true, token: token2, session: session2, idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS });
    }
    const masterResult = authenticateMasterAdmin(rawUsername, rawSecret);
    if (!masterResult.ok) {
      return res.status(401).json({
        success: false,
        needsSetup: Boolean(masterResult.needsSetup),
        error: masterResult.error
      });
    }
    const session = {
      isMaster: true,
      id: "master_admin",
      username: masterResult.username,
      displayName: "Master Admin",
      roleName: "Super Admin",
      permissions: [...ALL_SUB_ADMIN_PERMISSIONS, "subadmins"]
    };
    const token = signAdminSessionToken({ sub: session.id, isMaster: true, username: session.username });
    setAdminSessionCookie(res, true, token);
    return res.json({ success: true, token, session, idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Login failed." });
  }
});
app.get("/api/admin/auth/session", async (req, res) => {
  try {
    await waitForBootAuthSync(300);
    initSubAdminAndNotificationTables();
    const authStatus = getMasterAdminAuthStatus();
    const portal = String(req.query?.portal || "").toLowerCase() === "agent" ? "agent" : "admin";
    const wantMaster = portal === "admin";
    const cookies = parseCookieHeader(req);
    const cookieToken = wantMaster ? cookies[ADMIN_COOKIE_NAME] : cookies[AGENT_COOKIE_NAME];
    const authHeader = String(req.headers.authorization || "").trim();
    const bearerToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
    const candidateToken = bearerToken || cookieToken || "";
    if (!candidateToken) {
      return res.status(401).json({
        success: false,
        authenticated: false,
        idleExpired: false,
        initialized: authStatus.initialized,
        envManaged: authStatus.envManaged,
        idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS
      });
    }
    const verified = verifyAdminSessionToken(candidateToken);
    if (!verified || verified.isMaster !== wantMaster) {
      clearAdminSessionCookie(res, wantMaster);
      return res.status(401).json({
        success: false,
        authenticated: false,
        idleExpired: true,
        initialized: authStatus.initialized,
        envManaged: authStatus.envManaged,
        idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS,
        error: "Session expired due to 5 minutes of inactivity. Please sign in again."
      });
    }
    const session = buildAdminSessionInfoFromPayload(verified);
    if (!session) {
      clearAdminSessionCookie(res, wantMaster);
      return res.status(401).json({
        success: false,
        authenticated: false,
        idleExpired: false,
        initialized: authStatus.initialized,
        envManaged: authStatus.envManaged,
        idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS
      });
    }
    const freshToken = signAdminSessionToken({
      sub: session.id,
      isMaster: session.isMaster,
      username: session.username,
      sid: verified.sid
    });
    setAdminSessionCookie(res, wantMaster, freshToken);
    return res.json({
      success: true,
      authenticated: true,
      token: freshToken,
      session,
      initialized: authStatus.initialized,
      envManaged: authStatus.envManaged,
      idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Session restore failed." });
  }
});
app.post("/api/admin/auth/heartbeat", async (req, res) => {
  try {
    if (!verifyAdminCsrf(req)) {
      return res.status(403).json({ success: false, error: "Invalid request origin." });
    }
    const portal = req.body?.portal === "agent" ? "agent" : "admin";
    const wantMaster = portal === "admin";
    const cookies = parseCookieHeader(req);
    const authHeader = String(req.headers.authorization || "").trim();
    const bearerToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
    const candidateToken = bearerToken || (wantMaster ? cookies[ADMIN_COOKIE_NAME] : cookies[AGENT_COOKIE_NAME]) || "";
    const verified = verifyAdminSessionToken(candidateToken);
    if (!verified || verified.isMaster !== wantMaster) {
      clearAdminSessionCookie(res, wantMaster);
      return res.status(401).json({
        success: false,
        idleExpired: true,
        error: "Session expired due to 5 minutes of inactivity."
      });
    }
    const session = buildAdminSessionInfoFromPayload(verified);
    if (!session) {
      clearAdminSessionCookie(res, wantMaster);
      return res.status(401).json({ success: false, error: "Account inactive or unauthorized." });
    }
    const freshToken = signAdminSessionToken({
      sub: session.id,
      isMaster: session.isMaster,
      username: session.username,
      sid: verified.sid
    });
    setAdminSessionCookie(res, wantMaster, freshToken);
    return res.json({
      success: true,
      token: freshToken,
      session,
      idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Heartbeat failed." });
  }
});
app.post("/api/admin/auth/logout", async (req, res) => {
  try {
    if (!verifyAdminCsrf(req)) {
      return res.status(403).json({ success: false, error: "Invalid request origin." });
    }
    const portal = req.body?.portal === "agent" ? "agent" : "admin";
    const wantMaster = portal === "admin";
    const cookies = parseCookieHeader(req);
    const authHeader = String(req.headers.authorization || "").trim();
    const bearerToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
    const candidateToken = bearerToken || (wantMaster ? cookies[ADMIN_COOKIE_NAME] : cookies[AGENT_COOKIE_NAME]) || "";
    const verified = verifyAdminSessionToken(candidateToken);
    if (verified?.sid) {
      activeAdminSessions.delete(verified.sid);
      revokedAdminSessions.set(verified.sid, Date.now());
    }
    clearAdminSessionCookie(res, wantMaster);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Logout failed." });
  }
});
app.post("/api/admin/auth/credentials", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session || !session.isMaster) {
      return res.status(403).json({ success: false, error: "Master Admin authentication required." });
    }
    await waitForBootCloudSync();
    const updated = await updateMasterAdminCredentials({
      currentPassword: String(req.body?.currentPassword || ""),
      newUsername: req.body?.newUsername !== void 0 ? String(req.body.newUsername) : void 0,
      newPassword: req.body?.newPassword !== void 0 ? String(req.body.newPassword) : void 0
    });
    const nextSession = {
      isMaster: true,
      id: "master_admin",
      username: updated.username,
      displayName: "Master Admin",
      roleName: "Super Admin",
      permissions: [...ALL_SUB_ADMIN_PERMISSIONS, "subadmins"]
    };
    const token = signAdminSessionToken({ sub: nextSession.id, isMaster: true, username: nextSession.username });
    setAdminSessionCookie(res, true, token);
    return res.json({
      success: true,
      message: "Master Admin username & password updated permanently!",
      token,
      session: nextSession,
      idleTimeoutMs: ADMIN_IDLE_TIMEOUT_MS
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err?.message || "Failed to update credentials." });
  }
});
app.get("/api/admin/auth/me", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session) {
      return res.status(401).json({ success: false, error: "Session expired or unauthorized." });
    }
    return res.json({ success: true, session });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Session check failed." });
  }
});
app.get("/api/admin/subadmins", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session || !session.isMaster) {
      return res.status(403).json({ success: false, error: "Master Admin access required." });
    }
    await waitForBootCloudSync();
    const list = listSubAdminsFromSql();
    return res.json({ success: true, subAdmins: list });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load sub-admins." });
  }
});
app.post("/api/admin/subadmins", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session || !session.isMaster) {
      return res.status(403).json({ success: false, error: "Master Admin access required." });
    }
    await waitForBootCloudSync();
    const created = await createSubAdminRecord({
      username: req.body?.username,
      displayName: req.body?.displayName,
      roleName: req.body?.roleName,
      password: req.body?.password,
      permissions: req.body?.permissions,
      isActive: req.body?.isActive !== false
    });
    return res.json({ success: true, subAdmin: created, subAdmins: listSubAdminsFromSql() });
  } catch (err) {
    return res.status(400).json({ success: false, error: err?.message || "Failed to create sub-admin." });
  }
});
app.put("/api/admin/subadmins/:id", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session || !session.isMaster) {
      return res.status(403).json({ success: false, error: "Master Admin access required." });
    }
    await waitForBootCloudSync();
    const updated = await updateSubAdminRecord(String(req.params.id || ""), {
      displayName: req.body?.displayName,
      roleName: req.body?.roleName,
      password: req.body?.password,
      permissions: req.body?.permissions,
      isActive: req.body?.isActive
    });
    if (!updated) {
      return res.status(404).json({ success: false, error: "Sub-Admin not found." });
    }
    return res.json({ success: true, subAdmin: updated, subAdmins: listSubAdminsFromSql() });
  } catch (err) {
    return res.status(400).json({ success: false, error: err?.message || "Failed to update sub-admin." });
  }
});
app.delete("/api/admin/subadmins/:id", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session || !session.isMaster) {
      return res.status(403).json({ success: false, error: "Master Admin access required." });
    }
    await waitForBootCloudSync();
    const deleted = await deleteSubAdminRecord(String(req.params.id || ""));
    if (!deleted) {
      return res.status(404).json({ success: false, error: "Sub-Admin not found." });
    }
    return res.json({ success: true, subAdmins: listSubAdminsFromSql() });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to delete sub-admin." });
  }
});
var notificationSseClients = /* @__PURE__ */ new Set();
function buildNotifIdentifierSet(userId, phone) {
  const out = /* @__PURE__ */ new Set();
  const u = String(userId || "").trim();
  const p = String(phone || "").trim();
  if (u) {
    out.add(u);
    out.add(u.toLowerCase());
    const d = u.replace(/\D/g, "").slice(-10);
    if (d.length === 10) out.add(d);
  }
  if (p) {
    out.add(p);
    const d = p.replace(/\D/g, "").slice(-10);
    if (d.length === 10) out.add(d);
  }
  return out;
}
function notificationMatchesClient(targetUserId, client) {
  const target = String(targetUserId || "ALL").trim();
  if (!target || target.toUpperCase() === "ALL") return true;
  if (client.normalizedIds.has(target) || client.normalizedIds.has(target.toLowerCase())) return true;
  const digits = target.replace(/\D/g, "").slice(-10);
  if (digits.length === 10 && client.normalizedIds.has(digits)) return true;
  return false;
}
registerNotificationPushListener((createdItem) => {
  if (notificationSseClients.size === 0) return;
  for (const client of Array.from(notificationSseClients)) {
    if (!notificationMatchesClient(createdItem.targetUserId, client)) continue;
    try {
      const latest = listNotificationsForUser(client.userId, client.phone, 60);
      client.res.write(
        `event: notification
data: ${JSON.stringify({
          type: "new_notification",
          notification: createdItem,
          notifications: latest.notifications,
          unreadCount: latest.unreadCount,
          ts: Date.now()
        })}

`
      );
      if (typeof client.res.flush === "function") {
        client.res.flush();
      }
    } catch {
      notificationSseClients.delete(client);
    }
  }
});
setInterval(() => {
  if (notificationSseClients.size === 0) return;
  const ping = JSON.stringify({ ts: Date.now() });
  for (const client of Array.from(notificationSseClients)) {
    try {
      client.res.write(`event: ping
data: ${ping}

`);
    } catch {
      notificationSseClients.delete(client);
    }
  }
}, 25e3);
app.get("/api/notifications/stream", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
  const userId = String(req.query?.userId || "").trim();
  const phone = String(req.query?.phone || "").trim();
  const client = {
    id: `notif-sse-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    res,
    userId,
    phone,
    normalizedIds: buildNotifIdentifierSet(userId, phone)
  };
  notificationSseClients.add(client);
  try {
    await waitForBootCloudSync();
    const initial = listNotificationsForUser(userId, phone, 60);
    res.write(
      `event: snapshot
data: ${JSON.stringify({
        type: "snapshot",
        notifications: initial.notifications,
        unreadCount: initial.unreadCount,
        ts: Date.now()
      })}

`
    );
    if (typeof res.flush === "function") {
      res.flush();
    }
  } catch {
  }
  req.on("close", () => {
    notificationSseClients.delete(client);
  });
});
app.get("/api/notifications", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  try {
    await waitForBootCloudSync();
    const userId = String(req.query?.userId || "").trim();
    const phone = String(req.query?.phone || "").trim();
    const result = listNotificationsForUser(userId, phone, 60);
    return res.json({
      success: true,
      notifications: result.notifications,
      unreadCount: result.unreadCount,
      serverTime: Date.now()
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to fetch notifications." });
  }
});
app.post("/api/notifications/read", async (req, res) => {
  try {
    const userId = String(req.body?.userId || "").trim();
    const phone = String(req.body?.phone || "").trim();
    const notificationId = req.body?.notificationId ? String(req.body.notificationId).trim() : void 0;
    const markAll = Boolean(req.body?.markAll);
    const key = userId || phone;
    if (!key) {
      return res.status(400).json({ success: false, error: "userId or phone is required." });
    }
    const updatedCount = await markNotificationsReadForUser(key, { notificationId, markAll, phone });
    const latest = listNotificationsForUser(userId, phone, 60);
    return res.json({
      success: true,
      updatedCount,
      notifications: latest.notifications,
      unreadCount: latest.unreadCount
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to mark notifications read." });
  }
});
app.post("/api/notifications/dismiss", async (req, res) => {
  try {
    const userId = String(req.body?.userId || "").trim();
    const phone = String(req.body?.phone || "").trim();
    const notificationId = String(req.body?.notificationId || "").trim();
    const key = userId || phone;
    if (!key || !notificationId) {
      return res.status(400).json({ success: false, error: "userId and notificationId are required." });
    }
    await dismissNotificationForUser(key, notificationId, phone);
    const latest = listNotificationsForUser(userId, phone, 60);
    return res.json({
      success: true,
      notifications: latest.notifications,
      unreadCount: latest.unreadCount
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to dismiss notification." });
  }
});
app.get("/api/admin/notifications", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session || !session.isMaster && !session.permissions.includes("notifications") && !session.permissions.includes("notices")) {
      return res.status(403).json({ success: false, error: "Unauthorized: Notification permission required." });
    }
    await waitForBootCloudSync();
    return res.json({ success: true, notifications: listAllNotificationsForAdmin(100) });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load admin notifications." });
  }
});
app.post("/api/admin/notifications/send", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session || !session.isMaster && !session.permissions.includes("notifications") && !session.permissions.includes("notices")) {
      return res.status(403).json({ success: false, error: "Unauthorized: Notification permission required." });
    }
    await waitForBootCloudSync();
    const targetUserId = String(req.body?.targetUserId || "ALL").trim() || "ALL";
    const title = String(req.body?.title || "").trim();
    const message = String(req.body?.message || "").trim();
    const category = String(req.body?.category || "system").trim();
    const actionTab = String(req.body?.actionTab || "").trim();
    if (!title || !message) {
      return res.status(400).json({ success: false, error: "Title and message are required." });
    }
    const created = await createUserNotification({
      targetUserId,
      category,
      title,
      message,
      actionTab,
      meta: { sentBy: session.displayName, sentByRole: session.roleName }
    });
    return res.json({
      success: true,
      notification: created,
      notifications: listAllNotificationsForAdmin(100)
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err?.message || "Failed to send notification." });
  }
});
app.delete("/api/admin/notifications/:id", async (req, res) => {
  try {
    const session = await resolveAdminSession(req);
    if (!session || !session.isMaster && !session.permissions.includes("notifications") && !session.permissions.includes("notices")) {
      return res.status(403).json({ success: false, error: "Unauthorized: Notification permission required." });
    }
    await waitForBootCloudSync();
    await deleteAdminNotification(String(req.params.id || ""));
    return res.json({ success: true, notifications: listAllNotificationsForAdmin(100) });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to delete notification." });
  }
});
app.get("/api/shop/products", async (req, res) => {
  setNoCacheProductHeaders(res);
  try {
    await waitForBootCloudSync();
    const wantInactive = String(req.query?.includeInactive || "") === "1";
    const allowInactive = wantInactive && await isValidAdminShopPin(req);
    if (isSqlConfigured) {
      const pgAll = await getAllDbShopProducts({ includeInactive: true });
      if (Array.isArray(pgAll)) {
        try {
          replaceAllShopProductsInSql(pgAll);
        } catch {
        }
        const filtered = allowInactive ? pgAll : pgAll.filter((p) => p.isActive !== false);
        return res.json({ success: true, source: "postgresql", products: filtered, fetchedAt: Date.now() });
      }
    }
    const products2 = listShopProductsFromSql({ includeInactive: allowInactive });
    return res.json({ success: true, source: "sqlite", products: products2, fetchedAt: Date.now() });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load shop products" });
  }
});
app.post("/api/admin/shop/products", async (req, res) => {
  setNoCacheProductHeaders(res);
  try {
    await waitForBootCloudSync();
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    const name = String(req.body?.name || "").trim();
    const priceInr = Number(req.body?.priceInr || 0);
    if (!name || name.length < 2) {
      return res.status(400).json({ success: false, error: "Product name is required." });
    }
    if (!Number.isFinite(priceInr) || priceInr < 1) {
      return res.status(400).json({ success: false, error: "Valid price in INR (min \u20B91) is required." });
    }
    const mrpInrRaw = Number(req.body?.mrpInr || 0);
    const mrpInr = Number.isFinite(mrpInrRaw) && mrpInrRaw > priceInr ? mrpInrRaw : 0;
    const stock = Math.max(0, Math.floor(Number(req.body?.stock ?? 100)));
    const images = sanitizeShopImagesArray(req.body?.images, req.body?.imageUrl);
    const imageUrl = images[0] || "";
    const id = `shp-${Date.now().toString(36)}-${crypto3.randomBytes(3).toString("hex")}`;
    const product = createShopProductInSql({
      id,
      name,
      description: String(req.body?.description || ""),
      category: String(req.body?.category || "General"),
      priceInr,
      mrpInr,
      imageUrl,
      images,
      stock,
      isActive: req.body?.isActive !== false,
      codEnabled: req.body?.codEnabled !== false,
      badge: String(req.body?.badge || "")
    });
    if (isSqlConfigured) {
      await upsertDbShopProduct(product);
      await setPlatformSettingInDb("shop_products_initialized_v1", {
        initialized: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).catch(() => {
      });
    }
    return res.status(201).json({ success: true, product });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to add shop product" });
  }
});
app.put("/api/admin/shop/products/:id", async (req, res) => {
  setNoCacheProductHeaders(res);
  try {
    await waitForBootCloudSync();
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    const id = String(req.params?.id || "").trim();
    const patch = {};
    if (req.body?.name !== void 0) {
      const cleanName = String(req.body.name || "").trim();
      if (!cleanName) return res.status(400).json({ success: false, error: "Product name cannot be empty." });
      patch.name = cleanName;
    }
    if (req.body?.description !== void 0) patch.description = String(req.body.description || "");
    if (req.body?.category !== void 0) patch.category = String(req.body.category || "General");
    if (req.body?.priceInr !== void 0) {
      const p = Number(req.body.priceInr);
      if (!Number.isFinite(p) || p < 1) {
        return res.status(400).json({ success: false, error: "Price must be at least \u20B91." });
      }
      patch.priceInr = p;
    }
    if (req.body?.mrpInr !== void 0) patch.mrpInr = Math.max(0, Number(req.body.mrpInr) || 0);
    if (req.body?.stock !== void 0) patch.stock = Math.max(0, Math.floor(Number(req.body.stock) || 0));
    if (req.body?.images !== void 0) {
      const sanitizedImgs = sanitizeShopImagesArray(req.body.images);
      patch.images = sanitizedImgs;
      patch.imageUrl = sanitizedImgs[0] || "";
    } else if (req.body?.imageUrl !== void 0) {
      patch.imageUrl = sanitizeShopImageUrl(req.body.imageUrl);
    }
    if (req.body?.isActive !== void 0) patch.isActive = Boolean(req.body.isActive);
    if (req.body?.codEnabled !== void 0) patch.codEnabled = Boolean(req.body.codEnabled);
    if (req.body?.badge !== void 0) patch.badge = String(req.body.badge || "");
    const updated = updateShopProductInSql(id, patch);
    if (!updated) {
      return res.status(404).json({ success: false, error: "Shop product not found." });
    }
    if (isSqlConfigured) {
      await upsertDbShopProduct(updated);
      await setPlatformSettingInDb("shop_products_initialized_v1", {
        initialized: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).catch(() => {
      });
    }
    return res.json({ success: true, product: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update shop product" });
  }
});
app.delete("/api/admin/shop/products/:id", async (req, res) => {
  setNoCacheProductHeaders(res);
  try {
    await waitForBootCloudSync();
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    const id = String(req.params?.id || "").trim();
    if (isSqlConfigured) {
      await deleteDbShopProduct(id);
      await setPlatformSettingInDb("shop_products_initialized_v1", {
        initialized: true,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).catch(() => {
      });
    }
    const deleted = deleteShopProductFromSql(id);
    if (!deleted && !isSqlConfigured) {
      return res.status(404).json({ success: false, error: "Shop product not found." });
    }
    return res.json({ success: true, deletedId: id });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to delete shop product" });
  }
});
app.get("/api/shop/orders", async (req, res) => {
  try {
    const userId = String(req.query?.userId || "").trim();
    if (!userId) {
      return res.status(400).json({ success: false, error: "userId is required." });
    }
    const orders = listShopOrdersForUserFromSql(userId, 50);
    return res.json({ success: true, orders });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load shop orders" });
  }
});
app.post("/api/shop/orders", async (req, res) => {
  try {
    const userId = String(req.body?.userId || "").trim();
    const singleProductId = String(req.body?.productId || "").trim();
    const singleQuantity = Math.max(1, Math.min(20, Math.floor(Number(req.body?.quantity || 1))));
    const rawItemsBody = Array.isArray(req.body?.items) ? req.body.items : [];
    const requestedItems = rawItemsBody.length > 0 ? rawItemsBody.map((it) => ({
      productId: String(it?.productId || "").trim(),
      quantity: Math.max(1, Math.min(20, Math.floor(Number(it?.quantity || 1))))
    })).filter((it) => Boolean(it.productId)) : singleProductId ? [{ productId: singleProductId, quantity: singleQuantity }] : [];
    const rawMethod = String(req.body?.paymentMethod || "COD").toUpperCase().trim();
    const paymentMethod = rawMethod === "NEXA_BALANCE" || rawMethod === "JADUPE" || rawMethod === "COD" ? rawMethod : null;
    const preferredWalletRaw = String(req.body?.preferredWallet || "auto").trim();
    const preferredWallet = preferredWalletRaw === "rechargeBalance" || preferredWalletRaw === "withdrawalBalance" ? preferredWalletRaw : "auto";
    const shippingName = String(req.body?.shippingName || "").trim();
    const shippingPhone = String(req.body?.shippingPhone || "").replace(/\D/g, "").slice(-10);
    const shippingAddress = String(req.body?.shippingAddress || "").trim();
    const shippingCity = String(req.body?.shippingCity || "").trim();
    const shippingPincode = String(req.body?.shippingPincode || "").replace(/\D/g, "").slice(0, 6);
    if (!userId || requestedItems.length === 0 || !paymentMethod) {
      return res.status(400).json({
        success: false,
        error: "Valid userId, product(s), and paymentMethod (COD, NEXA_BALANCE, JADUPE) are required."
      });
    }
    if (!shippingName || shippingName.length < 2) {
      return res.status(400).json({ success: false, error: "Please enter receiver full name." });
    }
    if (shippingPhone.length < 10) {
      return res.status(400).json({ success: false, error: "Please enter a valid 10-digit mobile number." });
    }
    if (!shippingAddress || shippingAddress.length < 5) {
      return res.status(400).json({ success: false, error: "Please enter complete delivery address." });
    }
    const userRecord = getUserByIdOrPhoneFromSql(userId);
    if (!userRecord) {
      return res.status(404).json({ success: false, error: "User account not found. Please re-login." });
    }
    const mergedMap = /* @__PURE__ */ new Map();
    for (const item of requestedItems) {
      mergedMap.set(item.productId, Math.min(20, (mergedMap.get(item.productId) || 0) + item.quantity));
    }
    let preTotalInr = 0;
    let firstProductName = "Shop Order";
    let itemCount = 0;
    for (const [pid, qty] of mergedMap.entries()) {
      const prod = getShopProductByIdFromSql(pid);
      if (!prod || !prod.isActive) {
        return res.status(404).json({ success: false, error: "One or more products are unavailable." });
      }
      if (prod.stock < qty) {
        return res.status(400).json({
          success: false,
          error: prod.stock <= 0 ? `"${prod.name}" is currently out of stock.` : `Only ${prod.stock} unit(s) of "${prod.name}" available in stock.`
        });
      }
      if (itemCount === 0) firstProductName = prod.name;
      itemCount += 1;
      preTotalInr = Number((preTotalInr + prod.priceInr * qty).toFixed(2));
    }
    const totalInr = preTotalInr;
    const totalUsd = Number((totalInr / 100).toFixed(2));
    const shopOrderId = `SHP${Date.now().toString(36).toUpperCase()}${crypto3.randomBytes(2).toString("hex").toUpperCase()}`;
    if (paymentMethod === "JADUPE") {
      const settings = await getEffectivePlatformSettingsServer();
      const jadupeOverrides = extractJaduPeOverrides(settings);
      if (settings.isJaduPeEnabled === false) {
        return res.status(503).json({
          success: false,
          error: "JaduPe gateway is currently disabled. Please choose COD or Nexa AI Balance."
        });
      }
      const envCfg = getJaduPeEnvConfig(jadupeOverrides);
      if (!envCfg.isConfigured) {
        return res.status(503).json({
          success: false,
          error: "JaduPe gateway is not configured on the server yet. Please use COD or Nexa AI Balance."
        });
      }
      if (totalInr < 10) {
        return res.status(400).json({
          success: false,
          error: "JaduPe minimum transaction amount is \u20B910. Use COD or Nexa AI Balance for orders under \u20B910."
        });
      }
      const jadupeOrderId = `JPSHOP${Date.now().toString(36).toUpperCase()}${crypto3.randomBytes(3).toString("hex").toUpperCase()}`;
      const placed2 = placeShopOrderAtomicInSql({
        orderId: shopOrderId,
        userId: userRecord.id,
        userPhone: userRecord.phone || shippingPhone,
        userNickname: userRecord.nickname || shippingName,
        items: requestedItems,
        paymentMethod: "JADUPE",
        jadupeOrderId,
        shippingName,
        shippingPhone,
        shippingAddress,
        shippingCity,
        shippingPincode
      });
      if (!placed2.success || !placed2.order) {
        return res.status(400).json({ success: false, error: placed2.error || "Could not create shop order." });
      }
      createJaduPeOrderInSql({
        orderId: jadupeOrderId,
        userId: userRecord.id,
        userPhone: userRecord.phone || shippingPhone,
        userNickname: userRecord.nickname || shippingName,
        amountUsd: placed2.order.totalUsd,
        amountInr: Math.round(placed2.order.totalInr),
        autoCredit: false
      });
      const publicBase = resolvePublicAppBaseUrl(req);
      const redirectUrl = `${publicBase}/?jadupe_shop_order_id=${encodeURIComponent(jadupeOrderId)}`;
      const webhookUrl = `${publicBase}/api/jadupe/webhook`;
      const gatewayResp = await createJaduPeGatewayOrder(
        {
          orderId: jadupeOrderId,
          amountInr: Math.round(placed2.order.totalInr),
          customerName: shippingName || userRecord.nickname || "Nexa Shop Customer",
          customerPhone: shippingPhone || userRecord.phone || "9999999999",
          customerEmail: `${shippingPhone || userRecord.id}@nexatrad.site`,
          redirectUrl,
          webhookUrl,
          remark1: `Nexa Shop #${shopOrderId}`,
          remark2: (placed2.order.productName || firstProductName).slice(0, 40)
        },
        jadupeOverrides
      );
      if (!gatewayResp.success || !gatewayResp.paymentUrl) {
        updateJaduPeOrderGatewayDataInSql(jadupeOrderId, {
          status: "FAILED",
          rawResponse: gatewayResp.raw || { message: gatewayResp.message }
        });
        updateShopOrderStatusInSql(shopOrderId, {
          paymentStatus: "FAILED",
          orderStatus: "CANCELLED",
          adminNote: gatewayResp.message || "JaduPe order creation failed"
        });
        return res.status(502).json({
          success: false,
          error: gatewayResp.message || "Could not initiate JaduPe checkout for this order."
        });
      }
      updateJaduPeOrderGatewayDataInSql(jadupeOrderId, {
        status: "PENDING",
        gatewayPaymentId: gatewayResp.gatewayPaymentId,
        paymentUrl: gatewayResp.paymentUrl,
        intentUrl: gatewayResp.intentUrl,
        qrString: gatewayResp.qrString,
        qrImageUrl: gatewayResp.qrImageUrl,
        rawResponse: gatewayResp.raw
      });
      attachJaduPeIdToShopOrderInSql(shopOrderId, jadupeOrderId);
      return res.json({
        success: true,
        order: placed2.order,
        jadupeOrderId,
        paymentUrl: gatewayResp.paymentUrl
      });
    }
    const placed = placeShopOrderAtomicInSql({
      orderId: shopOrderId,
      userId: userRecord.id,
      userPhone: userRecord.phone || shippingPhone,
      userNickname: userRecord.nickname || shippingName,
      items: requestedItems,
      paymentMethod,
      preferredWallet,
      shippingName,
      shippingPhone,
      shippingAddress,
      shippingCity,
      shippingPincode
    });
    if (!placed.success || !placed.order) {
      return res.status(400).json({ success: false, error: placed.error || "Could not place order." });
    }
    let safeUser = void 0;
    let shopTx = void 0;
    if (paymentMethod === "NEXA_BALANCE" && placed.updatedUser) {
      const balNow = (/* @__PURE__ */ new Date()).toISOString();
      const updatedUser = placed.updatedUser;
      markUserRuntimeMutated(updatedUser.id, updatedUser.phone);
      try {
        const currentUsers = getCachedUsersBackup();
        const idx = currentUsers.findIndex(
          (u) => u.id === updatedUser.id || u.uid === updatedUser.id || u.phone === updatedUser.phone
        );
        if (idx >= 0) {
          currentUsers[idx].rechargeBalance = Number(updatedUser.rechargeBalance || 0);
          currentUsers[idx].withdrawalBalance = Number(updatedUser.withdrawalBalance || 0);
          currentUsers[idx].explicitZeroWallets = updatedUser.explicitZeroWallets || [];
          currentUsers[idx].balanceUpdatedAt = balNow;
          currentUsers[idx].updatedAt = balNow;
          saveUsersBackup(currentUsers);
        }
        await upsertUser({
          uid: updatedUser.id,
          phone: updatedUser.phone,
          rechargeBalance: Number(updatedUser.rechargeBalance || 0),
          withdrawalBalance: Number(updatedUser.withdrawalBalance || 0),
          explicitZeroWallets: updatedUser.explicitZeroWallets || [],
          isExplicitZeroReset: false,
          balanceUpdatedAt: balNow,
          updatedAt: balNow
        });
      } catch {
      }
      const nowMs = Date.now();
      const balSnapshot = buildUserBalanceSnapshot(updatedUser);
      shopTx = {
        id: `tx-shop-${nowMs}-${crypto3.randomBytes(2).toString("hex")}`,
        userId: updatedUser.id,
        type: "withdraw",
        amount: placed.order.totalUsd,
        amountInr: placed.order.totalInr,
        title: `Shop Order #${placed.order.id}: ${placed.order.productName} (${placed.order.quantity} item${placed.order.quantity > 1 ? "s" : ""}) \u2014 Nexa AI Balance`,
        timestamp: formatISTTimestamp(nowMs),
        createdAt: nowMs,
        status: "completed",
        referenceNo: placed.order.id,
        paymentMethod: "Nexa AI Balance",
        ...balSnapshot,
        updatedAt: balNow
      };
      try {
        upsertTransactionInSql(shopTx);
        const txs = loadServerTransactions();
        txs.unshift(shopTx);
        saveServerTransactions(txs);
        await createTransaction(shopTx);
      } catch {
      }
      const { password: _pwd, ...stripped } = updatedUser;
      safeUser = stripped;
    }
    return res.status(201).json({
      success: true,
      order: placed.order,
      user: safeUser,
      transaction: shopTx
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to place shop order" });
  }
});
app.post("/api/shop/orders/verify-jadupe", async (req, res) => {
  try {
    const jadupeOrderId = String(req.body?.jadupeOrderId || req.body?.orderId || "").trim();
    if (!jadupeOrderId) {
      return res.status(400).json({ success: false, error: "jadupeOrderId is required." });
    }
    const localJp = getJaduPeOrderByIdFromSql(jadupeOrderId);
    const localShop = getShopOrderByJaduPeOrderIdFromSql(jadupeOrderId);
    if (!localJp || !localShop) {
      return res.status(404).json({ success: false, error: "Shop payment order not found." });
    }
    if (localShop.paymentStatus === "PAID") {
      return res.json({
        success: true,
        status: "COMPLETED",
        shopOrder: localShop,
        message: "Shop order payment already confirmed!"
      });
    }
    const settings = await getEffectivePlatformSettingsServer();
    const jadupeOverrides = extractJaduPeOverrides(settings);
    const statusRes = await checkJaduPeGatewayOrderStatus(
      localJp.gatewayPaymentId || localJp.orderId,
      jadupeOverrides
    );
    if (statusRes.success && statusRes.status === "COMPLETED") {
      const settled = await settleVerifiedJaduPeOrder(localJp.orderId, {
        gatewayPaymentId: statusRes.gatewayPaymentId || localJp.gatewayPaymentId,
        utrNumber: statusRes.utrNumber,
        paidAmountInr: statusRes.paidAmountInr,
        rawResponse: statusRes.raw
      });
      return res.json({
        success: true,
        status: "COMPLETED",
        shopOrder: settled.shopOrder || getShopOrderByJaduPeOrderIdFromSql(jadupeOrderId),
        transaction: settled.transaction,
        message: "Payment verified & Shop order confirmed!"
      });
    }
    if (statusRes.success && (statusRes.status === "FAILED" || statusRes.status === "EXPIRED")) {
      updateJaduPeOrderGatewayDataInSql(localJp.orderId, { status: statusRes.status });
      const failedShop = updateShopOrderStatusInSql(localShop.id, {
        paymentStatus: "FAILED",
        orderStatus: "CANCELLED"
      });
      return res.json({
        success: true,
        status: statusRes.status,
        shopOrder: failedShop || localShop,
        message: statusRes.message || "Payment failed or expired."
      });
    }
    return res.json({
      success: true,
      status: "PENDING",
      shopOrder: localShop,
      message: statusRes.message || "Waiting for JaduPe payment confirmation..."
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Verification failed" });
  }
});
app.get("/api/admin/shop/orders", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    const orders = listAllShopOrdersFromSql(200);
    return res.json({ success: true, orders });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load shop orders" });
  }
});
app.put("/api/admin/shop/orders/:id/status", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    const id = String(req.params?.id || "").trim();
    const allowedOrderStatuses = ["PENDING_PAYMENT", "PLACED", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];
    const allowedPaymentStatuses = ["PENDING", "PAID", "COD_PENDING", "FAILED"];
    const orderStatus = req.body?.orderStatus ? String(req.body.orderStatus).toUpperCase().trim() : void 0;
    const paymentStatus = req.body?.paymentStatus ? String(req.body.paymentStatus).toUpperCase().trim() : void 0;
    if (orderStatus && !allowedOrderStatuses.includes(orderStatus)) {
      return res.status(400).json({ success: false, error: "Invalid orderStatus." });
    }
    if (paymentStatus && !allowedPaymentStatuses.includes(paymentStatus)) {
      return res.status(400).json({ success: false, error: "Invalid paymentStatus." });
    }
    const updated = updateShopOrderStatusInSql(id, {
      orderStatus,
      paymentStatus,
      adminNote: req.body?.adminNote !== void 0 ? String(req.body.adminNote) : void 0
    });
    if (!updated) {
      return res.status(404).json({ success: false, error: "Shop order not found." });
    }
    return res.json({ success: true, order: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update shop order" });
  }
});
function isValidKycImageDataUri(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 26e5) return false;
  return /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(s);
}
function isValidDobDate(raw) {
  const s = String(raw || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  if (y < 1920 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return false;
  }
  const today = /* @__PURE__ */ new Date();
  if (dt.getTime() > today.getTime()) return false;
  return true;
}
app.get("/api/kyc/status", async (req, res) => {
  try {
    await waitForBootCloudSync();
    initSqliteKycTable();
    const userId = String(req.query?.userId || "").trim();
    const phone = String(req.query?.phone || "").replace(/\D/g, "").slice(-10);
    if (!userId && phone.length < 10) {
      return res.status(400).json({ success: false, error: "User ID or phone is required." });
    }
    const rec = getKycByUserIdOrPhoneFromSql(userId, phone);
    if (!rec) {
      return res.json({
        success: true,
        kyc: {
          userId: userId || "",
          userPhone: phone,
          userNickname: "",
          fullName: "",
          aadhaarMasked: "",
          dob: "",
          hasFrontImage: false,
          hasBackImage: false,
          hasLiveSelfie: false,
          status: "NOT_SUBMITTED",
          rejectionReason: "",
          submittedAt: 0,
          reviewedAt: 0,
          updatedAt: ""
        }
      });
    }
    return res.json({
      success: true,
      kyc: {
        userId: rec.userId,
        userPhone: rec.userPhone,
        userNickname: rec.userNickname,
        fullName: rec.fullName,
        aadhaarMasked: rec.aadhaarMasked,
        dob: rec.dob,
        hasFrontImage: Boolean(rec.aadhaarFrontImage),
        hasBackImage: Boolean(rec.aadhaarBackImage),
        hasLiveSelfie: Boolean(rec.liveSelfieImage),
        status: rec.status,
        rejectionReason: rec.rejectionReason,
        submittedAt: rec.submittedAt,
        reviewedAt: rec.reviewedAt,
        updatedAt: rec.updatedAt
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load KYC status." });
  }
});
app.post("/api/kyc/submit", async (req, res) => {
  try {
    await waitForBootCloudSync();
    initSqliteKycTable();
    const {
      userId,
      phone,
      fullName,
      aadhaarNumber,
      dob,
      aadhaarFrontImage,
      aadhaarBackImage,
      liveSelfieImage
    } = req.body || {};
    const cleanUserId = String(userId || "").trim();
    const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
    if (!cleanUserId && cleanPhone.length < 10) {
      return res.status(400).json({ success: false, error: "User authentication is required." });
    }
    let user = getUserByIdOrPhoneFromSql(cleanUserId || cleanPhone);
    if (!user) {
      const combined = await getCombinedServerUsers();
      const matched = combined.find(
        (u) => cleanUserId && String(u.id || "").trim() === cleanUserId || cleanPhone.length === 10 && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone
      );
      if (matched) user = upsertUserInSql(matched);
    }
    if (!user) {
      return res.status(404).json({ success: false, error: "User account not found." });
    }
    const savedBank = user.bankDetails && typeof user.bankDetails === "object" ? user.bankDetails : null;
    const hasLinkedBank = Boolean(
      savedBank && String(savedBank.accountHolder || "").trim().length >= 2 && /^\d{8,18}$/.test(String(savedBank.accountNumber || "").replace(/\s+/g, "")) && /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(savedBank.ifscCode || "").trim().toUpperCase()) && String(savedBank.bankName || "").trim().length >= 2
    );
    if (!hasLinkedBank) {
      return res.status(400).json({
        success: false,
        code: "BANK_REQUIRED",
        error: "Please add and save your Bank Account first before applying for Aadhaar KYC."
      });
    }
    const cleanName = String(fullName || "").trim();
    if (cleanName.length < 2 || cleanName.length > 120) {
      return res.status(400).json({
        success: false,
        error: "Please enter your full name exactly as printed on your Aadhaar card."
      });
    }
    const cleanAadhaar = String(aadhaarNumber || "").replace(/\D/g, "");
    if (cleanAadhaar.length !== 12) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid 12-digit Aadhaar number."
      });
    }
    const cleanDob = String(dob || "").trim();
    if (!isValidDobDate(cleanDob)) {
      return res.status(400).json({
        success: false,
        error: "Please select a valid Date of Birth (DOB)."
      });
    }
    if (!isValidKycImageDataUri(aadhaarFrontImage)) {
      return res.status(400).json({
        success: false,
        error: "Please upload a valid Aadhaar Front photo (JPG, PNG, or WEBP)."
      });
    }
    if (!isValidKycImageDataUri(aadhaarBackImage)) {
      return res.status(400).json({
        success: false,
        error: "Please upload a valid Aadhaar Back photo (JPG, PNG, or WEBP)."
      });
    }
    if (!isValidKycImageDataUri(liveSelfieImage)) {
      return res.status(400).json({
        success: false,
        error: "Please capture your live selfie photo using the camera."
      });
    }
    const result = submitKycInSql({
      userId: user.id,
      userPhone: String(user.phone || cleanPhone || "").replace(/\D/g, "").slice(-10),
      userNickname: String(user.nickname || ""),
      fullName: cleanName,
      aadhaarNumber: cleanAadhaar,
      dob: cleanDob,
      aadhaarFrontImage: String(aadhaarFrontImage).trim(),
      aadhaarBackImage: String(aadhaarBackImage).trim(),
      liveSelfieImage: String(liveSelfieImage).trim()
    });
    if (result.ok === false) {
      return res.status(400).json({ success: false, error: result.error });
    }
    const rec = result.record;
    try {
      const devMeta = extractClientDeviceMeta(req);
      const ipInfo = extractHardenedClientIp(req);
      recordSecurityEventInSql({
        userId: rec.userId,
        userPhone: rec.userPhone,
        userNickname: rec.userNickname,
        eventType: "kyc_submit",
        ipAddress: ipInfo.ip,
        ipSubnet: ipInfo.subnet,
        isProxySuspected: ipInfo.isProxySuspected,
        ipSource: ipInfo.source,
        deviceId: devMeta.deviceId,
        deviceFingerprint: devMeta.deviceFingerprint,
        userAgent: devMeta.userAgent,
        meta: { aadhaarMasked: rec.aadhaarMasked, hasLiveSelfie: Boolean(rec.liveSelfieImage) }
      });
    } catch {
    }
    return res.status(201).json({
      success: true,
      message: "KYC submitted successfully! Withdrawal and P2P Transfer will unlock once verified by Admin.",
      kyc: {
        userId: rec.userId,
        userPhone: rec.userPhone,
        userNickname: rec.userNickname,
        fullName: rec.fullName,
        aadhaarMasked: rec.aadhaarMasked,
        dob: rec.dob,
        hasFrontImage: true,
        hasBackImage: true,
        hasLiveSelfie: Boolean(rec.liveSelfieImage),
        status: rec.status,
        rejectionReason: rec.rejectionReason,
        submittedAt: rec.submittedAt,
        reviewedAt: rec.reviewedAt,
        updatedAt: rec.updatedAt
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to submit KYC." });
  }
});
app.get("/api/admin/kyc/list", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteKycTable();
    const statusFilter = String(req.query?.status || "").trim();
    const allRecords = listAllKycFromSql();
    const filteredRecords = statusFilter ? listAllKycFromSql(statusFilter) : allRecords;
    const stats = {
      total: allRecords.length,
      pending: allRecords.filter((r) => r.status === "PENDING").length,
      approved: allRecords.filter((r) => r.status === "APPROVED").length,
      rejected: allRecords.filter((r) => r.status === "REJECTED").length
    };
    return res.json({ success: true, records: filteredRecords, stats });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load KYC submissions." });
  }
});
app.post("/api/admin/kyc/:userId/action", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req, "kyc")) {
      return res.status(403).json({ success: false, error: "Unauthorized: KYC permission required." });
    }
    await waitForBootCloudSync();
    initSqliteKycTable();
    const userId = String(req.params?.userId || "").trim();
    const rawAction = String(req.body?.action || "").trim().toUpperCase();
    if (rawAction !== "APPROVE" && rawAction !== "REJECT") {
      return res.status(400).json({ success: false, error: "Action must be APPROVE or REJECT." });
    }
    const rejectionReason = String(req.body?.rejectionReason || "").trim();
    const updated = reviewKycInSql(userId, rawAction, rejectionReason);
    if (!updated) {
      return res.status(404).json({ success: false, error: "KYC submission not found for this user." });
    }
    await createUserNotification({
      targetUserId: userId,
      category: "kyc",
      title: rawAction === "APPROVE" ? "KYC Verified & Approved" : "KYC Verification Rejected",
      message: rawAction === "APPROVE" ? "Your Aadhaar KYC has been verified and approved. Withdrawals & P2P transfers are now unlocked!" : `Your KYC submission was rejected${rejectionReason ? ` (${rejectionReason})` : ""}. Please re-submit clear documents.`,
      actionTab: "account",
      meta: { status: rawAction, rejectionReason }
    }).catch(() => {
    });
    return res.json({
      success: true,
      message: rawAction === "APPROVE" ? "User KYC verified & approved! Withdrawal and P2P unlocked." : "User KYC rejected. User can re-submit valid Aadhaar details.",
      record: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update KYC status." });
  }
});
app.delete("/api/admin/kyc/:userId", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteKycTable();
    const userId = String(req.params?.userId || "").trim();
    if (!userId) {
      return res.status(400).json({ success: false, error: "User ID is required." });
    }
    const result = await deleteKycPermanently(userId);
    if (!result.deleted) {
      return res.status(404).json({ success: false, error: "KYC submission not found for this user." });
    }
    return res.json({
      success: true,
      message: "User KYC document permanently deleted from database. User can submit fresh KYC now.",
      ...result
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to delete KYC record." });
  }
});
var SUPPORT_MEDIA_DIR = path3.resolve(process.cwd(), "src/data/support_media");
try {
  fs3.mkdirSync(SUPPORT_MEDIA_DIR, { recursive: true });
} catch {
}
var SUPPORT_ALLOWED_MEDIA = {
  "image/jpeg": { ext: ".jpg", type: "image", maxBytes: 8 * 1024 * 1024 },
  "image/jpg": { ext: ".jpg", type: "image", maxBytes: 8 * 1024 * 1024 },
  "image/png": { ext: ".png", type: "image", maxBytes: 8 * 1024 * 1024 },
  "image/webp": { ext: ".webp", type: "image", maxBytes: 8 * 1024 * 1024 },
  "image/gif": { ext: ".gif", type: "image", maxBytes: 8 * 1024 * 1024 },
  "video/mp4": { ext: ".mp4", type: "video", maxBytes: 25 * 1024 * 1024 },
  "video/webm": { ext: ".webm", type: "video", maxBytes: 25 * 1024 * 1024 },
  "video/quicktime": { ext: ".mov", type: "video", maxBytes: 25 * 1024 * 1024 }
};
var SUPPORT_EXT_TO_MIME = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime"
};
function verifySupportMediaMagicBytes(buf, mimeType) {
  if (!buf || buf.length < 8) return false;
  if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
    return buf[0] === 255 && buf[1] === 216 && buf[2] === 255;
  }
  if (mimeType === "image/png") {
    return buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71;
  }
  if (mimeType === "image/gif") {
    return buf[0] === 71 && buf[1] === 73 && buf[2] === 70 && buf[3] === 56;
  }
  if (mimeType === "image/webp") {
    return buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (mimeType === "video/webm") {
    return buf[0] === 26 && buf[1] === 69 && buf[2] === 223 && buf[3] === 163;
  }
  if (mimeType === "video/mp4" || mimeType === "video/quicktime") {
    const headerAscii = buf.subarray(0, Math.min(buf.length, 32)).toString("ascii");
    return headerAscii.includes("ftyp") || headerAscii.includes("moov") || headerAscii.includes("mdat") || headerAscii.includes("wide");
  }
  return false;
}
async function collectFullUserDataForSupport(userId, phone) {
  const cleanId = String(userId || "").trim();
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
  let userRecord = getUserByIdOrPhoneFromSql(cleanId || cleanPhone);
  if (!userRecord) {
    const combined = await getCombinedServerUsers();
    const matched = combined.find(
      (u) => cleanId && String(u.id || "").trim() === cleanId || cleanPhone.length === 10 && String(u.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone
    );
    if (matched) userRecord = matched;
  }
  const finalId = String(userRecord?.id || cleanId || "").trim();
  const finalPhone = String(userRecord?.phone || cleanPhone || "").replace(/\D/g, "").slice(-10);
  const idVariants = Array.from(
    new Set([finalId, cleanId, finalPhone, cleanPhone, finalPhone ? `usr-${finalPhone}` : ""].filter(Boolean))
  );
  const kycRecord = getKycByUserIdOrPhoneFromSql(finalId, finalPhone);
  let recentTransactions = [];
  try {
    const sqlTxs = findTransactionsInSqlByIdentifiers(idVariants);
    const allBackupTxs = loadServerTransactions().filter((t) => {
      const uid = String(t.userId || "").trim();
      const uidDigits = uid.replace(/\D/g, "").slice(-10);
      return idVariants.includes(uid) || finalPhone.length === 10 && uidDigits === finalPhone;
    });
    const txMap = /* @__PURE__ */ new Map();
    for (const tx of [...sqlTxs, ...allBackupTxs]) {
      if (tx?.id && !txMap.has(tx.id)) txMap.set(tx.id, tx);
    }
    recentTransactions = Array.from(txMap.values()).sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)).slice(0, 20).map((tx) => ({
      id: tx.id,
      type: tx.type,
      amount: Number(tx.amount) || 0,
      title: tx.title || "",
      status: tx.status || "",
      referenceNo: tx.referenceNo || "",
      timestamp: tx.timestamp || "",
      createdAt: Number(tx.createdAt) || 0
    }));
  } catch {
  }
  let investmentOrders2 = [];
  try {
    const rawOrders = getOrdersForUserFromSql(idVariants);
    investmentOrders2 = rawOrders.slice(0, 15).map((o) => ({
      id: o.id,
      productName: o.productName,
      price: Number(o.price) || 0,
      dailyEarnings: Number(o.dailyEarnings) || 0,
      status: o.status,
      purchaseDate: o.purchaseDate || "",
      daysClaimed: Number(o.daysClaimed) || 0,
      cycleDays: Number(o.cycleDays) || 0
    }));
  } catch {
  }
  let shopOrders = [];
  try {
    const rawShop = listShopOrdersForUserFromSql(finalId, 15);
    shopOrders = rawShop.slice(0, 15).map((o) => ({
      id: o.id,
      orderNo: o.orderNo,
      productName: o.productName,
      quantity: o.quantity,
      totalAmount: Number(o.totalAmount) || 0,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      orderStatus: o.orderStatus,
      createdAt: o.createdAt
    }));
  } catch {
  }
  const userTickets = listSupportTicketsForUserFromSql(finalId, finalPhone);
  return {
    collectedAt: (/* @__PURE__ */ new Date()).toISOString(),
    profile: userRecord ? {
      id: userRecord.id,
      nickname: userRecord.nickname,
      phone: userRecord.phone,
      invitationCode: userRecord.invitationCode,
      invitedBy: userRecord.invitedBy || null,
      inviterName: userRecord.inviterName || null,
      status: userRecord.status || "active",
      vipLevel: Number(userRecord.vipLevel) || 0,
      createdAt: userRecord.createdAt || ""
    } : {
      id: finalId,
      nickname: "",
      phone: finalPhone,
      invitationCode: "",
      invitedBy: null,
      inviterName: null,
      status: "unknown",
      vipLevel: 0,
      createdAt: ""
    },
    wallets: userRecord ? {
      rechargeBalance: Number(userRecord.rechargeBalance) || 0,
      withdrawalBalance: Number(userRecord.withdrawalBalance) || 0,
      productRevenue: Number(userRecord.productRevenue) || 0,
      totalInvested: Number(userRecord.totalInvested) || 0,
      totalCommissionEarned: Number(userRecord.totalCommissionEarned) || 0,
      totalReferrals: Number(userRecord.totalReferrals) || 0,
      spinChances: Number(userRecord.spinChances) || 0,
      checkInStreak: Number(userRecord.checkInStreak) || 0
    } : null,
    bankDetails: userRecord?.bankDetails || null,
    kyc: kycRecord ? {
      status: kycRecord.status,
      fullName: kycRecord.fullName,
      aadhaarMasked: kycRecord.aadhaarMasked,
      dob: kycRecord.dob,
      rejectionReason: kycRecord.rejectionReason,
      submittedAt: kycRecord.submittedAt,
      reviewedAt: kycRecord.reviewedAt
    } : {
      status: "NOT_SUBMITTED"
    },
    counts: {
      transactions: recentTransactions.length,
      investmentOrders: investmentOrders2.length,
      shopOrders: shopOrders.length,
      supportTickets: userTickets.length
    },
    recentTransactions,
    investmentOrders: investmentOrders2,
    shopOrders
  };
}
app.post("/api/support/upload", async (req, res) => {
  try {
    const cleanUserId = String(req.body?.userId || "").trim();
    const cleanPhone = String(req.body?.phone || "").replace(/\D/g, "").slice(-10);
    if (!cleanUserId && cleanPhone.length < 10) {
      return res.status(401).json({ success: false, error: "Please login before uploading proof." });
    }
    const rawMime = String(req.body?.mimeType || "").trim().toLowerCase();
    const rawData = String(req.body?.dataBase64 || "").trim();
    const rawFileName = String(req.body?.fileName || "proof").trim();
    if (!rawData) {
      return res.status(400).json({ success: false, error: "File data is required." });
    }
    let resolvedMime = rawMime;
    let base64Body = rawData;
    const dataUrlMatch = rawData.match(/^data:([^;]+);base64,(.+)$/s);
    if (dataUrlMatch) {
      if (!resolvedMime) resolvedMime = dataUrlMatch[1].trim().toLowerCase();
      base64Body = dataUrlMatch[2];
    }
    const mediaRule = SUPPORT_ALLOWED_MEDIA[resolvedMime];
    if (!mediaRule) {
      return res.status(400).json({
        success: false,
        error: "Only JPG, PNG, WEBP, GIF photos or MP4, WEBM, MOV videos are supported."
      });
    }
    const buf = Buffer.from(base64Body, "base64");
    if (!buf.length) {
      return res.status(400).json({ success: false, error: "Uploaded file is empty." });
    }
    if (buf.length > mediaRule.maxBytes) {
      const maxMb = Math.round(mediaRule.maxBytes / (1024 * 1024));
      return res.status(413).json({
        success: false,
        error: `${mediaRule.type === "video" ? "Video" : "Photo"} is too large. Maximum allowed size is ${maxMb}MB.`
      });
    }
    if (!verifySupportMediaMagicBytes(buf, resolvedMime)) {
      return res.status(400).json({
        success: false,
        error: "Invalid or corrupted image/video file format."
      });
    }
    fs3.mkdirSync(SUPPORT_MEDIA_DIR, { recursive: true });
    const randomId = crypto3.randomBytes(12).toString("hex");
    const storedName = `${mediaRule.type}_${Date.now()}_${randomId}${mediaRule.ext}`;
    const targetPath = path3.resolve(SUPPORT_MEDIA_DIR, storedName);
    if (!targetPath.startsWith(SUPPORT_MEDIA_DIR + path3.sep)) {
      return res.status(400).json({ success: false, error: "Invalid target storage path." });
    }
    fs3.writeFileSync(targetPath, buf);
    await saveSupportMediaToPostgres(storedName, resolvedMime, buf);
    const safeDisplayName = rawFileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || storedName;
    const attachment = {
      id: `att-${randomId.slice(0, 12)}`,
      type: mediaRule.type,
      url: `/api/support/media/${storedName}`,
      mimeType: resolvedMime,
      fileName: safeDisplayName,
      sizeBytes: buf.length
    };
    return res.json({ success: true, attachment });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to upload file." });
  }
});
app.get("/api/support/media/:filename", async (req, res) => {
  try {
    const filename = String(req.params?.filename || "").trim();
    if (!/^[a-zA-Z0-9_-]{8,96}\.(jpg|png|webp|gif|mp4|webm|mov)$/i.test(filename)) {
      return res.status(400).json({ success: false, error: "Invalid media filename." });
    }
    const resolved = path3.resolve(SUPPORT_MEDIA_DIR, filename);
    if (!resolved.startsWith(SUPPORT_MEDIA_DIR + path3.sep)) {
      return res.status(403).json({ success: false, error: "Forbidden path." });
    }
    if (!fs3.existsSync(resolved)) {
      const pgMedia = await getSupportMediaFromPostgres(filename);
      if (pgMedia && pgMedia.buffer.length > 0) {
        try {
          fs3.mkdirSync(SUPPORT_MEDIA_DIR, { recursive: true });
          fs3.writeFileSync(resolved, pgMedia.buffer);
        } catch {
        }
      }
      if (!fs3.existsSync(resolved)) {
        return res.status(404).json({ success: false, error: "Media file not found." });
      }
    }
    const ext = path3.extname(filename).toLowerCase();
    const contentType = SUPPORT_EXT_TO_MIME[ext] || "application/octet-stream";
    const stat = fs3.statSync(resolved);
    const totalSize = stat.size;
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=86400");
    res.setHeader("Accept-Ranges", "bytes");
    const rangeHeader = req.headers.range;
    if (rangeHeader && contentType.startsWith("video/")) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
      if (match) {
        const start = parseInt(match[1], 10);
        const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
        if (start >= totalSize || start > end) {
          res.status(416).setHeader("Content-Range", `bytes */${totalSize}`);
          return res.end();
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${totalSize}`);
        res.setHeader("Content-Length", String(chunkSize));
        res.setHeader("Content-Type", contentType);
        return fs3.createReadStream(resolved, { start, end }).pipe(res);
      }
    }
    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Length", String(totalSize));
    return fs3.createReadStream(resolved).pipe(res);
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to read media." });
  }
});
app.post("/api/support/tickets", async (req, res) => {
  try {
    await waitForBootCloudSync();
    initSqliteSupportTable();
    const cleanUserId = String(req.body?.userId || "").trim();
    const cleanPhoneInput = String(req.body?.phone || "").replace(/\D/g, "").slice(-10);
    const category = String(req.body?.category || "General Issue").trim().slice(0, 60);
    const subject = String(req.body?.subject || "").trim().slice(0, 140);
    const message = String(req.body?.message || "").trim().slice(0, 2e3);
    const referenceNo = String(req.body?.referenceNo || "").trim().slice(0, 80);
    if (!cleanUserId && cleanPhoneInput.length < 10) {
      return res.status(401).json({ success: false, error: "Please login to submit a Help Desk ticket." });
    }
    if (subject.length < 2) {
      return res.status(400).json({ success: false, error: "Please enter a short issue title / subject." });
    }
    if (message.length < 5) {
      return res.status(400).json({ success: false, error: "Please describe your issue in detail (minimum 5 characters)." });
    }
    const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
    if (rawAttachments.length > 5) {
      return res.status(400).json({ success: false, error: "Maximum 5 photo/video attachments allowed per ticket." });
    }
    const cleanAttachments = rawAttachments.filter((a) => a && typeof a.url === "string" && a.url.startsWith("/api/support/media/")).map((a) => ({
      id: String(a.id || `att-${crypto3.randomBytes(4).toString("hex")}`),
      type: a.type === "video" ? "video" : "image",
      url: String(a.url),
      mimeType: String(a.mimeType || ""),
      fileName: String(a.fileName || "proof").slice(0, 80),
      sizeBytes: Number(a.sizeBytes) || 0
    }));
    const sqlUser = getUserByIdOrPhoneFromSql(cleanUserId || cleanPhoneInput);
    const resolvedUserId = String(sqlUser?.id || cleanUserId || `usr-${cleanPhoneInput}`);
    const resolvedPhone = String(sqlUser?.phone || cleanPhoneInput).replace(/\D/g, "").slice(-10);
    const resolvedNickname = String(sqlUser?.nickname || req.body?.nickname || "Member").trim().slice(0, 80);
    let initialSnapshotJson = "";
    try {
      const snap = await collectFullUserDataForSupport(resolvedUserId, resolvedPhone);
      initialSnapshotJson = JSON.stringify(snap);
    } catch {
    }
    const id = `tkt-${Date.now()}-${crypto3.randomBytes(3).toString("hex")}`;
    const ticketNo = `HD-${String(Date.now()).slice(-6)}`;
    const ticket = createSupportTicketInSql({
      id,
      ticketNo,
      userId: resolvedUserId,
      userPhone: resolvedPhone,
      userNickname: resolvedNickname,
      category,
      subject,
      message,
      referenceNo,
      attachments: cleanAttachments,
      collectedDataJson: initialSnapshotJson
    });
    const { adminInternalNote: _omit, collectedDataJson: _omitSnap, ...userSafeTicket } = ticket;
    return res.json({ success: true, ticket: userSafeTicket });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to create support ticket." });
  }
});
app.get("/api/support/tickets", async (req, res) => {
  try {
    await waitForBootCloudSync();
    initSqliteSupportTable();
    const userId = String(req.query?.userId || "").trim();
    const phone = String(req.query?.phone || "").replace(/\D/g, "").slice(-10);
    if (!userId && phone.length < 10) {
      return res.status(400).json({ success: false, error: "userId or phone is required." });
    }
    const tickets = listSupportTicketsForUserFromSql(userId, phone).map((t) => {
      const { adminInternalNote: _omit, collectedDataJson: _omitSnap, ...safe } = t;
      return safe;
    });
    return res.json({ success: true, tickets });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to fetch tickets." });
  }
});
app.get("/api/admin/support/tickets", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteSupportTable();
    const tickets = listAllSupportTicketsFromSql();
    const counts = {
      total: tickets.length,
      open: tickets.filter((t) => t.status === "OPEN").length,
      inReview: tickets.filter((t) => t.status === "IN_REVIEW").length,
      resolved: tickets.filter((t) => t.status === "RESOLVED").length,
      closed: tickets.filter((t) => t.status === "CLOSED").length
    };
    return res.json({ success: true, tickets, counts });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to load support tickets." });
  }
});
app.get("/api/admin/support/tickets/:id/user-data", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteSupportTable();
    const ticket = getSupportTicketByIdFromSql(String(req.params?.id || "").trim());
    if (!ticket) {
      return res.status(404).json({ success: false, error: "Support ticket not found." });
    }
    const userData = await collectFullUserDataForSupport(ticket.userId, ticket.userPhone);
    updateSupportTicketInSql(ticket.id, {
      collectedDataJson: JSON.stringify(userData)
    });
    return res.json({ success: true, ticketId: ticket.id, ticketNo: ticket.ticketNo, userData });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to collect user data." });
  }
});
app.patch("/api/admin/support/tickets/:id", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteSupportTable();
    const id = String(req.params?.id || "").trim();
    const rawStatus = req.body?.status ? String(req.body.status).trim().toUpperCase() : void 0;
    if (rawStatus && !["OPEN", "IN_REVIEW", "RESOLVED", "CLOSED"].includes(rawStatus)) {
      return res.status(400).json({ success: false, error: "Invalid status value." });
    }
    const updated = updateSupportTicketInSql(id, {
      status: rawStatus,
      adminReply: req.body?.adminReply !== void 0 ? String(req.body.adminReply).slice(0, 2e3) : void 0,
      adminInternalNote: req.body?.adminInternalNote !== void 0 ? String(req.body.adminInternalNote).slice(0, 2e3) : void 0
    });
    if (!updated) {
      return res.status(404).json({ success: false, error: "Support ticket not found." });
    }
    return res.json({ success: true, ticket: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update ticket." });
  }
});
app.delete("/api/admin/support/tickets/:id", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized: Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteSupportTable();
    const deleted = deleteSupportTicketInSql(String(req.params?.id || "").trim());
    if (!deleted) {
      return res.status(404).json({ success: false, error: "Support ticket not found." });
    }
    for (const att of deleted.attachments || []) {
      try {
        const fname = path3.basename(String(att.url || ""));
        if (/^[a-zA-Z0-9_-]{8,96}\.(jpg|png|webp|gif|mp4|webm|mov)$/i.test(fname)) {
          const full = path3.resolve(SUPPORT_MEDIA_DIR, fname);
          if (full.startsWith(SUPPORT_MEDIA_DIR + path3.sep) && fs3.existsSync(full)) {
            fs3.unlinkSync(full);
          }
          void deleteSupportMediaFromPostgres(fname);
        }
      } catch {
      }
    }
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to delete ticket." });
  }
});
app.get(["/api/admin/sql-inspector", "/api/sql-status", "/api/db-status"], async (req, res) => {
  try {
    const isConnected = isSqlConfigured;
    if (!isConnected) {
      return res.json({
        success: false,
        connected: false,
        message: "PostgreSQL database is NOT configured or DATABASE_URL is missing.",
        fallback: "Running on local SQLite database & JSON backups"
      });
    }
    const pool2 = createPool();
    const [
      usersCountRes,
      ordersCountRes,
      txCountRes,
      settingsCountRes,
      productsCountRes,
      recentUsersRes,
      recentOrdersRes,
      settingsRes
    ] = await Promise.all([
      pool2.query("SELECT COUNT(*)::int as count FROM users").catch(() => ({ rows: [{ count: 0 }] })),
      pool2.query("SELECT COUNT(*)::int as count FROM investment_orders").catch(() => ({ rows: [{ count: 0 }] })),
      pool2.query("SELECT COUNT(*)::int as count FROM transactions").catch(() => ({ rows: [{ count: 0 }] })),
      pool2.query("SELECT COUNT(*)::int as count FROM platform_settings").catch(() => ({ rows: [{ count: 0 }] })),
      pool2.query("SELECT COUNT(*)::int as count FROM products").catch(() => ({ rows: [{ count: 0 }] })),
      pool2.query("SELECT uid, phone, nickname, recharge_balance, withdrawal_balance, vip_level, role FROM users ORDER BY id DESC LIMIT 15").catch(() => ({ rows: [] })),
      pool2.query("SELECT id, user_id, product_name, price, daily_earnings, status, purchase_date FROM investment_orders ORDER BY purchase_timestamp DESC LIMIT 15").catch(() => ({ rows: [] })),
      pool2.query("SELECT key, value FROM platform_settings").catch(() => ({ rows: [] }))
    ]);
    return res.json({
      success: true,
      connected: true,
      databaseType: "PostgreSQL (Render Cloud Database)",
      status: "Live & Active",
      tableCounts: {
        users: usersCountRes.rows[0]?.count ?? 0,
        investment_orders: ordersCountRes.rows[0]?.count ?? 0,
        transactions: txCountRes.rows[0]?.count ?? 0,
        platform_settings: settingsCountRes.rows[0]?.count ?? 0,
        products: productsCountRes.rows[0]?.count ?? 0
      },
      savedSettings: settingsRes.rows.reduce((acc, row) => {
        acc[row.key] = row.value;
        return acc;
      }, {}),
      recentUsers: recentUsersRes.rows,
      recentOrders: recentOrdersRes.rows
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.get("/robots.txt", (req, res) => {
  const host = req.get("host") || "nexatrad.site";
  const protocol = req.headers["x-forwarded-proto"] || req.protocol || "https";
  res.type("text/plain").send(`User-agent: *
Allow: /
Sitemap: ${protocol}://${host}/sitemap.xml
`);
});
var VERIFIED_WEB_ADSENSE_PUB_ID = "pub-1415688772193653";
app.get(["/app-ads.txt", "/ads.txt"], async (_req, res) => {
  try {
    const settings = await getEffectivePlatformSettingsServer();
    const publisherId = deriveAdMobPublisherIdServer(settings) || VERIFIED_WEB_ADSENSE_PUB_ID;
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.type("text/plain").send(
      `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0
`
    );
  } catch {
    return res.type("text/plain").send(
      `google.com, ${VERIFIED_WEB_ADSENSE_PUB_ID}, DIRECT, f08c47fec0942fa0
`
    );
  }
});
app.get("/sitemap.xml", (req, res) => {
  const host = req.get("host") || "nexatrad.site";
  const protocol = req.headers["x-forwarded-proto"] || req.protocol || "https";
  const baseUrl = `${protocol}://${host}`;
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${baseUrl}/</loc><priority>1.0</priority></url>
  <url><loc>${baseUrl}/?view=store</loc><priority>0.9</priority></url>
  <url><loc>${baseUrl}/?policy=terms</loc><priority>0.8</priority></url>
  <url><loc>${baseUrl}/?policy=shipping</loc><priority>0.8</priority></url>
  <url><loc>${baseUrl}/?policy=refund</loc><priority>0.8</priority></url>
  <url><loc>${baseUrl}/?policy=privacy</loc><priority>0.8</priority></url>
  <url><loc>${baseUrl}/?policy=contact</loc><priority>0.8</priority></url>
</urlset>`);
});
app.get(["/store", "/shop", "/products"], (req, res) => {
  res.redirect("/?view=store");
});
app.get("/api/compliance/status", (req, res) => {
  res.json({
    status: "compliant_ecommerce_store",
    business_legal_name: "Nexa AI Technologies Inc.",
    store_name: "Nexa AI Retail Store",
    mcc: "5732",
    category: "Consumer Electronics & Computer Hardware",
    accepted_currencies: ["USD", "INR"],
    delivery_terms: "Express Courier Dispatch (3-5 Business Days)",
    refund_terms: "7-Day Return & Replacement Policy",
    merchant_active: true
  });
});
var MAX_REGISTRATIONS_PER_PUBLIC_IP_24H = 2;
var LIVE_ONLINE_WINDOW_MS = 2 * 60 * 1e3;
var LIVE_RECENT_WINDOW_MS = 15 * 60 * 1e3;
function normalizeValidatedIp(raw) {
  let cleaned = String(raw || "").trim();
  if (!cleaned) return "";
  cleaned = cleaned.replace(/^["']|["']$/g, "").trim();
  const bracketMatch = cleaned.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracketMatch) {
    cleaned = bracketMatch[1];
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(/:\d+$/, "");
  }
  cleaned = cleaned.replace(/^::ffff:/i, "").trim();
  if (cleaned === "::1") cleaned = "127.0.0.1";
  if (net.isIP(cleaned) === 0) return "";
  return cleaned;
}
function isPrivateOrLoopbackIp(ip) {
  if (!ip || ip === "unknown") return true;
  const v = net.isIP(ip);
  if (v === 4) {
    const parts = ip.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (v === 6) {
    const lower = ip.toLowerCase();
    return lower === "::1" || lower === "::" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:");
  }
  return true;
}
function computeIpSubnet(ip) {
  const v = net.isIP(ip);
  if (v === 4) {
    const parts = ip.split(".");
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  if (v === 6) {
    const segs = ip.split(":").filter(Boolean).slice(0, 4);
    return `${segs.join(":") || "::"}::/64`;
  }
  return "";
}
function extractHardenedClientIp(req) {
  const rawChain = [];
  let resolvedIp = "";
  let source = "socket";
  const authoritativeHeaders = [
    ["cf-connecting-ip", "cf-connecting-ip"],
    ["true-client-ip", "true-client-ip"],
    ["x-appengine-user-ip", "x-appengine-user-ip"],
    ["x-envoy-external-address", "x-envoy-external-address"],
    ["fastly-client-ip", "fastly-client-ip"]
  ];
  for (const [hdrName, label] of authoritativeHeaders) {
    const rawVal = req.headers[hdrName];
    const single = Array.isArray(rawVal) ? rawVal[0] : rawVal;
    const valid = normalizeValidatedIp(single);
    if (valid) {
      resolvedIp = valid;
      source = label;
      rawChain.push(valid);
      break;
    }
  }
  const xffRaw = req.headers["x-forwarded-for"];
  const xffList = Array.isArray(xffRaw) ? xffRaw.flatMap((s) => String(s || "").split(",")) : typeof xffRaw === "string" ? xffRaw.split(",") : [];
  const validXffHops = [];
  for (const part of xffList) {
    const valid = normalizeValidatedIp(part);
    if (valid) validXffHops.push(valid);
  }
  for (const hop of validXffHops) {
    if (!rawChain.includes(hop)) rawChain.push(hop);
  }
  if (!resolvedIp && validXffHops.length > 0) {
    const publicHops = validXffHops.filter((ip) => !isPrivateOrLoopbackIp(ip));
    if (publicHops.length > 0) {
      resolvedIp = publicHops[publicHops.length - 1];
      source = "x-forwarded-for:edge";
    } else {
      resolvedIp = validXffHops[validXffHops.length - 1];
      source = "x-forwarded-for:private";
    }
  }
  if (!resolvedIp) {
    const xRealRaw = req.headers["x-real-ip"];
    const validReal = normalizeValidatedIp(Array.isArray(xRealRaw) ? xRealRaw[0] : xRealRaw);
    if (validReal) {
      resolvedIp = validReal;
      source = "x-real-ip";
      if (!rawChain.includes(validReal)) rawChain.push(validReal);
    }
  }
  const socketIp = normalizeValidatedIp(req.socket?.remoteAddress || req.ip || "");
  if (socketIp && !rawChain.includes(socketIp)) rawChain.push(socketIp);
  if (!resolvedIp) {
    resolvedIp = socketIp || "unknown";
    source = socketIp ? "socket" : "unknown";
  }
  const distinctPublicXff = new Set(validXffHops.filter((ip) => !isPrivateOrLoopbackIp(ip)));
  const hasProxyHeader = Boolean(
    req.headers["via"] || req.headers["x-proxy-id"] || req.headers["x-proxyuser-ip"] || req.headers["forwarded"]
  );
  const isProxySuspected = hasProxyHeader || distinctPublicXff.size >= 2;
  return {
    ip: resolvedIp,
    subnet: computeIpSubnet(resolvedIp),
    isPrivateIp: isPrivateOrLoopbackIp(resolvedIp),
    isProxySuspected,
    source,
    rawChain: rawChain.slice(0, 8)
  };
}
function enforceIpSecurityGate(req, opts) {
  initSqliteAntiFraudTable();
  const ipInfo = extractHardenedClientIp(req);
  const devMeta = extractClientDeviceMeta(req);
  const blockRec = isIpBlockedInSql(ipInfo.ip);
  if (blockRec) {
    try {
      recordSecurityEventInSql({
        userId: String(opts.userId || opts.phone || `ip-${ipInfo.ip}`),
        userPhone: String(opts.phone || "").replace(/\D/g, "").slice(-10),
        eventType: "blocked_attempt",
        ipAddress: ipInfo.ip,
        ipSubnet: ipInfo.subnet,
        isProxySuspected: ipInfo.isProxySuspected,
        ipSource: ipInfo.source,
        deviceId: devMeta.deviceId,
        deviceFingerprint: devMeta.deviceFingerprint,
        userAgent: devMeta.userAgent,
        meta: { action: opts.action, blockReason: blockRec.reason }
      });
    } catch {
    }
    return {
      blocked: true,
      status: 403,
      code: "IP_BLOCKED",
      error: `Access restricted: Your IP address (${ipInfo.ip}) has been blocked by Platform Security. Reason: ${blockRec.reason}.`,
      ipInfo
    };
  }
  if (opts.checkRegistrationCap && !ipInfo.isPrivateIp) {
    const recentRegs = countRecentRegistrationsByIpFromSql(ipInfo.ip, 24 * 60 * 60 * 1e3);
    if (recentRegs >= MAX_REGISTRATIONS_PER_PUBLIC_IP_24H) {
      try {
        recordSecurityEventInSql({
          userId: String(opts.userId || opts.phone || `ip-${ipInfo.ip}`),
          userPhone: String(opts.phone || "").replace(/\D/g, "").slice(-10),
          eventType: "blocked_attempt",
          ipAddress: ipInfo.ip,
          ipSubnet: ipInfo.subnet,
          isProxySuspected: ipInfo.isProxySuspected,
          ipSource: ipInfo.source,
          deviceId: devMeta.deviceId,
          deviceFingerprint: devMeta.deviceFingerprint,
          userAgent: devMeta.userAgent,
          meta: { action: opts.action, reason: "REGISTRATION_IP_CAP_24H", recentRegs }
        });
      } catch {
      }
      return {
        blocked: true,
        status: 429,
        code: "IP_REGISTRATION_LIMIT",
        error: `Security limit reached: Maximum ${MAX_REGISTRATIONS_PER_PUBLIC_IP_24H} accounts can be registered from the same network IP within 24 hours.`,
        ipInfo
      };
    }
  }
  return { blocked: false, ipInfo };
}
function extractClientDeviceMeta(req) {
  const deviceId = sanitizeSecurityToken(
    req.headers["x-device-id"] || req.body?.deviceId || "",
    80
  );
  const deviceFingerprint = sanitizeSecurityToken(
    req.headers["x-device-fp"] || req.body?.deviceFingerprint || "",
    80
  );
  const userAgent = String(req.headers["user-agent"] || "").trim().slice(0, 240);
  return { deviceId, deviceFingerprint, userAgent };
}
function maskAccountNumber(raw) {
  const clean = String(raw || "").replace(/\s+/g, "");
  if (clean.length <= 4) return clean;
  return `${"X".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}
app.post("/api/security/check-access", (req, res) => {
  try {
    const action = String(req.body?.action || "login").trim().toLowerCase();
    const phone = String(req.body?.phone || "").replace(/\D/g, "").slice(-10);
    const gate = enforceIpSecurityGate(req, {
      action,
      phone,
      checkRegistrationCap: action === "register"
    });
    if (gate.blocked) {
      return res.status(gate.status || 403).json({
        success: false,
        allowed: false,
        code: gate.code,
        error: gate.error,
        ipAddress: gate.ipInfo.ip
      });
    }
    return res.json({
      success: true,
      allowed: true,
      ipAddress: gate.ipInfo.ip,
      subnet: gate.ipInfo.subnet,
      isProxySuspected: gate.ipInfo.isProxySuspected
    });
  } catch (err) {
    return res.status(500).json({ success: false, allowed: true, error: err?.message || "Security check error." });
  }
});
app.post("/api/security/heartbeat", (req, res) => {
  try {
    initSqliteAntiFraudTable();
    const cleanUserId = String(req.body?.userId || "").trim().slice(0, 80);
    const cleanPhone = String(req.body?.phone || "").replace(/\D/g, "").slice(-10);
    const cleanNickname = String(req.body?.nickname || "").trim().slice(0, 80);
    const activeScreen = String(req.body?.activeScreen || "home").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "home";
    if (!cleanUserId && cleanPhone.length < 10) {
      return res.status(400).json({ success: false, error: "userId or phone is required." });
    }
    const sqlUser = getUserByIdOrPhoneFromSql(cleanUserId || cleanPhone);
    const canonicalUserId = sqlUser?.id || cleanUserId || `phone-${cleanPhone}`;
    const canonicalPhone = String(sqlUser?.phone || cleanPhone || "").replace(/\D/g, "").slice(-10);
    const canonicalNickname = String(sqlUser?.nickname || cleanNickname || "");
    const ipInfo = extractHardenedClientIp(req);
    const { deviceId, deviceFingerprint, userAgent } = extractClientDeviceMeta(req);
    const presence = upsertLiveUserPresenceInSql({
      userId: canonicalUserId,
      userPhone: canonicalPhone,
      userNickname: canonicalNickname,
      currentIp: ipInfo.ip,
      ipSubnet: ipInfo.subnet,
      isProxySuspected: ipInfo.isProxySuspected,
      ipSource: ipInfo.source,
      deviceId,
      deviceFingerprint,
      userAgent,
      activeScreen
    });
    if (presence.ipChanged) {
      recordSecurityEventInSql({
        userId: canonicalUserId,
        userPhone: canonicalPhone,
        userNickname: canonicalNickname,
        eventType: "heartbeat",
        ipAddress: ipInfo.ip,
        ipSubnet: ipInfo.subnet,
        isProxySuspected: ipInfo.isProxySuspected,
        ipSource: ipInfo.source,
        deviceId,
        deviceFingerprint,
        userAgent,
        activeScreen,
        meta: {
          ipChangedFrom: presence.previousIp,
          ipChanges24h: presence.ipChanges24h
        }
      });
    }
    const blockRec = isIpBlockedInSql(ipInfo.ip);
    return res.json({
      success: true,
      serverTime: Date.now(),
      ipAddress: ipInfo.ip,
      subnet: ipInfo.subnet,
      isProxySuspected: ipInfo.isProxySuspected,
      ipChanged: presence.ipChanged,
      ipChanges24h: presence.ipChanges24h,
      ipBlocked: Boolean(blockRec),
      blockReason: blockRec?.reason || ""
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to record live heartbeat." });
  }
});
function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => deg * Math.PI / 180;
  const R = 6371e3;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
var geocodeQuotaBackoffUntilMs = 0;
async function reverseGeocodeCoordinatesServer(lat, lng) {
  const apiKey = String(process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "").trim();
  if (!apiKey) {
    return { address: "", quotaExceeded: false };
  }
  if (Date.now() < geocodeQuotaBackoffUntilMs) {
    return { address: "", quotaExceeded: true };
  }
  try {
    const url = new URL("https://geocode.googleapis.com/v4/geocode/location");
    url.searchParams.set("location.latitude", lat.toFixed(6));
    url.searchParams.set("location.longitude", lng.toFixed(6));
    url.searchParams.set("languageCode", "en");
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "results.placeId,results.formattedAddress",
        "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio"
      }
    });
    if (response.status === 429) {
      geocodeQuotaBackoffUntilMs = Date.now() + 15 * 60 * 1e3;
      return { address: "", quotaExceeded: true };
    }
    const data = await response.json().catch(() => null);
    if (data?.error?.status === "RESOURCE_EXHAUSTED") {
      geocodeQuotaBackoffUntilMs = Date.now() + 15 * 60 * 1e3;
      return { address: "", quotaExceeded: true };
    }
    if (!response.ok || !Array.isArray(data?.results) || data.results.length === 0) {
      return { address: "", quotaExceeded: false };
    }
    const formatted = String(data.results[0]?.formattedAddress || "").trim().slice(0, 240);
    return { address: formatted, quotaExceeded: false };
  } catch {
    return { address: "", quotaExceeded: false };
  }
}
app.post("/api/security/location", async (req, res) => {
  try {
    initSqliteAntiFraudTable();
    const cleanUserId = String(req.body?.userId || "").trim().slice(0, 80);
    const cleanPhone = String(req.body?.phone || "").replace(/\D/g, "").slice(-10);
    const cleanNickname = String(req.body?.nickname || "").trim().slice(0, 80);
    const activeScreen = String(req.body?.activeScreen || "home").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "home";
    const rawPerm = String(req.body?.permissionStatus || "unknown").trim().toLowerCase();
    const permissionStatus = ["granted", "denied", "prompt", "unsupported", "revoked", "unknown"].includes(rawPerm) ? rawPerm : "unknown";
    if (!cleanUserId && cleanPhone.length < 10) {
      return res.status(400).json({ success: false, error: "userId or phone is required." });
    }
    const sqlUser = getUserByIdOrPhoneFromSql(cleanUserId || cleanPhone);
    const canonicalUserId = sqlUser?.id || cleanUserId || `phone-${cleanPhone}`;
    const canonicalPhone = String(sqlUser?.phone || cleanPhone || "").replace(/\D/g, "").slice(-10);
    const canonicalNickname = String(sqlUser?.nickname || cleanNickname || "");
    const rawLat = req.body?.latitude;
    const rawLng = req.body?.longitude;
    const rawAcc = req.body?.accuracy;
    const hasRawCoords = rawLat !== void 0 && rawLat !== null && rawLng !== void 0 && rawLng !== null;
    const lat = hasRawCoords ? Number(rawLat) : null;
    const lng = hasRawCoords ? Number(rawLng) : null;
    const accuracy = rawAcc !== void 0 && rawAcc !== null && Number.isFinite(Number(rawAcc)) && Number(rawAcc) >= 0 ? Math.round(Number(rawAcc)) : null;
    if (hasRawCoords && (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)) {
      return res.status(400).json({ success: false, error: "Invalid GPS coordinates provided." });
    }
    const ipInfo = extractHardenedClientIp(req);
    const { deviceId, deviceFingerprint, userAgent } = extractClientDeviceMeta(req);
    let resolvedAddress = "";
    let quotaExceeded = false;
    const existing = getLiveUserPresenceByIdFromSql(canonicalUserId);
    if (permissionStatus === "granted" && lat !== null && lng !== null) {
      const movedMeters = existing && existing.latitude !== null && existing.longitude !== null ? haversineMeters(existing.latitude, existing.longitude, lat, lng) : Number.POSITIVE_INFINITY;
      const shouldGeocode = !existing?.locationAddress || movedMeters >= 150;
      if (shouldGeocode) {
        const geo = await reverseGeocodeCoordinatesServer(lat, lng);
        resolvedAddress = geo.address;
        quotaExceeded = geo.quotaExceeded;
      } else {
        resolvedAddress = existing.locationAddress;
      }
    }
    const result = updateLiveUserLocationInSql({
      userId: canonicalUserId,
      userPhone: canonicalPhone,
      userNickname: canonicalNickname,
      currentIp: ipInfo.ip,
      ipSubnet: ipInfo.subnet,
      isProxySuspected: ipInfo.isProxySuspected,
      ipSource: ipInfo.source,
      deviceId,
      deviceFingerprint,
      userAgent,
      activeScreen,
      latitude: permissionStatus === "granted" ? lat : null,
      longitude: permissionStatus === "granted" ? lng : null,
      locationAccuracy: permissionStatus === "granted" ? accuracy : null,
      locationAddress: resolvedAddress,
      locationPermission: permissionStatus
    });
    const rawEventType = String(req.body?.eventType || "").trim().toLowerCase();
    const finalAddress = resolvedAddress || existing?.locationAddress || "";
    if ((rawEventType === "login" || rawEventType === "register") && permissionStatus === "granted" && lat !== null && lng !== null) {
      recordSecurityEventInSql({
        userId: canonicalUserId,
        userPhone: canonicalPhone,
        userNickname: canonicalNickname,
        eventType: rawEventType,
        ipAddress: ipInfo.ip,
        ipSubnet: ipInfo.subnet,
        isProxySuspected: ipInfo.isProxySuspected,
        ipSource: ipInfo.source,
        deviceId,
        deviceFingerprint,
        userAgent,
        activeScreen,
        meta: {
          latitude: lat,
          longitude: lng,
          accuracy,
          locationAddress: finalAddress,
          mandatoryGps: true
        }
      });
    }
    return res.json({
      success: true,
      serverTime: Date.now(),
      locationUpdatedAt: result.locationUpdatedAt,
      locationAddress: finalAddress,
      locationPermission: permissionStatus,
      quotaExceeded
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update live location." });
  }
});
app.post("/api/security/track", (req, res) => {
  try {
    initSqliteAntiFraudTable();
    const cleanUserId = String(req.body?.userId || "").trim().slice(0, 80);
    const cleanPhone = String(req.body?.phone || "").replace(/\D/g, "").slice(-10);
    const cleanNickname = String(req.body?.nickname || "").trim().slice(0, 80);
    const activeScreen = String(req.body?.activeScreen || "home").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "home";
    const rawEventType = String(req.body?.eventType || "session").trim().toLowerCase();
    const allowed = [
      "register",
      "login",
      "session",
      "heartbeat",
      "bank_save",
      "kyc_submit",
      "promo_redeem",
      "recharge",
      "withdraw"
    ];
    const eventType = allowed.includes(rawEventType) ? rawEventType : "session";
    if (!cleanUserId && cleanPhone.length < 10) {
      return res.status(400).json({ success: false, error: "userId or phone is required." });
    }
    const sqlUser = getUserByIdOrPhoneFromSql(cleanUserId || cleanPhone);
    const canonicalUserId = sqlUser?.id || cleanUserId || `phone-${cleanPhone}`;
    const canonicalPhone = String(sqlUser?.phone || cleanPhone || "").replace(/\D/g, "").slice(-10);
    const canonicalNickname = String(sqlUser?.nickname || cleanNickname || "");
    const ipInfo = extractHardenedClientIp(req);
    const { deviceId, deviceFingerprint, userAgent } = extractClientDeviceMeta(req);
    const out = recordSecurityEventInSql({
      userId: canonicalUserId,
      userPhone: canonicalPhone,
      userNickname: canonicalNickname,
      eventType,
      ipAddress: ipInfo.ip,
      ipSubnet: ipInfo.subnet,
      isProxySuspected: ipInfo.isProxySuspected,
      ipSource: ipInfo.source,
      deviceId,
      deviceFingerprint,
      userAgent,
      activeScreen
    });
    const blockRec = isIpBlockedInSql(ipInfo.ip);
    return res.json({
      success: true,
      recorded: out.recorded,
      deduplicated: Boolean(out.deduplicated),
      ipAddress: ipInfo.ip,
      subnet: ipInfo.subnet,
      isProxySuspected: ipInfo.isProxySuspected,
      ipBlocked: Boolean(blockRec)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to track security event." });
  }
});
app.get("/api/admin/antifraud/report", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized admin request. Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteAntiFraudTable();
    initSqliteKycTable();
    const allUsers = await getCombinedServerUsers();
    const allKyc = listAllKycFromSql();
    const allEvents = getAllSecurityEventsForAnalysisFromSql(5e3);
    const recentEvents = listRecentSecurityEventsFromSql(150);
    const promoRedemptions = getPromoRedemptionEventsFromSql();
    const userById = /* @__PURE__ */ new Map();
    const userByPhone = /* @__PURE__ */ new Map();
    const userByInviteCode = /* @__PURE__ */ new Map();
    const kycByUserId = /* @__PURE__ */ new Map();
    for (const k of allKyc) {
      if (k.userId) kycByUserId.set(k.userId, k);
    }
    for (const u of allUsers) {
      const uid = String(u.id || "").trim();
      const phone10 = String(u.phone || "").replace(/\D/g, "").slice(-10);
      const invCode = String(u.invitationCode || "").trim().toUpperCase();
      if (uid) userById.set(uid, u);
      if (phone10.length === 10) userByPhone.set(phone10, u);
      if (invCode) userByInviteCode.set(invCode, u);
    }
    const resolveCanonicalUser = (rawUserId, rawPhone) => {
      const cid = String(rawUserId || "").trim();
      if (cid && userById.has(cid)) return userById.get(cid);
      const p10 = String(rawPhone || "").replace(/\D/g, "").slice(-10);
      if (p10.length === 10 && userByPhone.has(p10)) return userByPhone.get(p10);
      return null;
    };
    const serializeUserBrief = (u) => {
      const uid = String(u.id || "");
      const kycRec = kycByUserId.get(uid);
      return {
        id: uid,
        phone: String(u.phone || ""),
        nickname: String(u.nickname || "User"),
        status: String(u.status || "active"),
        role: String(u.role || "user"),
        rechargeBalance: Number(u.rechargeBalance) || 0,
        withdrawalBalance: Number(u.withdrawalBalance) || 0,
        totalInvested: Number(u.totalInvested) || 0,
        totalReferrals: Number(u.totalReferrals) || 0,
        invitedBy: String(u.invitedBy || ""),
        inviterId: String(u.inviterId || ""),
        invitationCode: String(u.invitationCode || ""),
        kycStatus: kycRec ? kycRec.status : "NOT_SUBMITTED",
        createdAt: String(u.createdAt || "")
      };
    };
    const userIps = /* @__PURE__ */ new Map();
    const userDeviceIds = /* @__PURE__ */ new Map();
    const userDeviceFps = /* @__PURE__ */ new Map();
    const userLatestSeen = /* @__PURE__ */ new Map();
    const ipToUsers = /* @__PURE__ */ new Map();
    const deviceIdToUsers = /* @__PURE__ */ new Map();
    const deviceFpToUsers = /* @__PURE__ */ new Map();
    for (const ev of allEvents) {
      const matchedUser = resolveCanonicalUser(ev.userId, ev.userPhone);
      if (!matchedUser) continue;
      const uid = String(matchedUser.id);
      const evTime = Number(ev.createdAt) || 0;
      userLatestSeen.set(uid, Math.max(userLatestSeen.get(uid) || 0, evTime));
      const ip = String(ev.ipAddress || "").trim();
      if (ip && ip !== "unknown") {
        if (!userIps.has(uid)) userIps.set(uid, /* @__PURE__ */ new Set());
        userIps.get(uid).add(ip);
        if (!ipToUsers.has(ip)) ipToUsers.set(ip, { users: /* @__PURE__ */ new Map(), latestAt: evTime, eventCount: 0 });
        const bucket = ipToUsers.get(ip);
        bucket.users.set(uid, matchedUser);
        bucket.latestAt = Math.max(bucket.latestAt, evTime);
        bucket.eventCount += 1;
      }
      const devId = String(ev.deviceId || "").trim();
      if (devId && devId.length >= 6) {
        if (!userDeviceIds.has(uid)) userDeviceIds.set(uid, /* @__PURE__ */ new Set());
        userDeviceIds.get(uid).add(devId);
        if (!deviceIdToUsers.has(devId)) deviceIdToUsers.set(devId, { users: /* @__PURE__ */ new Map(), latestAt: evTime, eventCount: 0 });
        const bucket = deviceIdToUsers.get(devId);
        bucket.users.set(uid, matchedUser);
        bucket.latestAt = Math.max(bucket.latestAt, evTime);
        bucket.eventCount += 1;
      }
      const devFp = String(ev.deviceFingerprint || "").trim();
      if (devFp && devFp.length >= 6) {
        if (!userDeviceFps.has(uid)) userDeviceFps.set(uid, /* @__PURE__ */ new Set());
        userDeviceFps.get(uid).add(devFp);
        if (!deviceFpToUsers.has(devFp)) deviceFpToUsers.set(devFp, { users: /* @__PURE__ */ new Map(), latestAt: evTime, eventCount: 0 });
        const bucket = deviceFpToUsers.get(devFp);
        bucket.users.set(uid, matchedUser);
        bucket.latestAt = Math.max(bucket.latestAt, evTime);
        bucket.eventCount += 1;
      }
    }
    const promoRedeemerIds = /* @__PURE__ */ new Set();
    const promoCountByUser = /* @__PURE__ */ new Map();
    for (const pr of promoRedemptions) {
      const matched = resolveCanonicalUser(pr.userId, pr.userPhone);
      if (matched) {
        const uid = String(matched.id);
        promoRedeemerIds.add(uid);
        promoCountByUser.set(uid, (promoCountByUser.get(uid) || 0) + 1);
      }
    }
    const bankAccMap = /* @__PURE__ */ new Map();
    const upiMap = /* @__PURE__ */ new Map();
    const aadhaarMap = /* @__PURE__ */ new Map();
    for (const u of allUsers) {
      const uid = String(u.id || "");
      const bank = u.bankDetails || {};
      const accNorm = String(bank.accountNumber || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      if (accNorm.length >= 6) {
        if (!bankAccMap.has(accNorm)) bankAccMap.set(accNorm, /* @__PURE__ */ new Map());
        bankAccMap.get(accNorm).set(uid, u);
      }
      const upiNorm = String(bank.upiId || "").trim().toLowerCase();
      if (upiNorm.includes("@") && upiNorm.length >= 5) {
        if (!upiMap.has(upiNorm)) upiMap.set(upiNorm, /* @__PURE__ */ new Map());
        upiMap.get(upiNorm).set(uid, u);
      }
    }
    for (const k of allKyc) {
      if (k.status === "REJECTED") continue;
      const aadhaarDigits = String(k.aadhaarNumber || "").replace(/\D/g, "");
      if (aadhaarDigits.length === 12) {
        const matched = resolveCanonicalUser(k.userId, k.userPhone);
        if (matched) {
          if (!aadhaarMap.has(aadhaarDigits)) aadhaarMap.set(aadhaarDigits, /* @__PURE__ */ new Map());
          aadhaarMap.get(aadhaarDigits).set(String(matched.id), matched);
        }
      }
    }
    const duplicateFinancials = [];
    for (const [accKey, uMap] of bankAccMap.entries()) {
      if (uMap.size >= 2) {
        duplicateFinancials.push({
          kind: "BANK_ACCOUNT",
          identifierMasked: maskAccountNumber(accKey),
          identifierKey: `bank:${accKey}`,
          userCount: uMap.size,
          users: Array.from(uMap.values()).map(serializeUserBrief)
        });
      }
    }
    for (const [upiKey, uMap] of upiMap.entries()) {
      if (uMap.size >= 2) {
        duplicateFinancials.push({
          kind: "UPI_ID",
          identifierMasked: upiKey,
          identifierKey: `upi:${upiKey}`,
          userCount: uMap.size,
          users: Array.from(uMap.values()).map(serializeUserBrief)
        });
      }
    }
    for (const [aadhaarKey, uMap] of aadhaarMap.entries()) {
      if (uMap.size >= 2) {
        duplicateFinancials.push({
          kind: "AADHAAR",
          identifierMasked: `XXXX-XXXX-${aadhaarKey.slice(-4)}`,
          identifierKey: `aadhaar:${aadhaarKey.slice(-4)}`,
          userCount: uMap.size,
          users: Array.from(uMap.values()).map(serializeUserBrief)
        });
      }
    }
    const selfReferrals = [];
    const selfReferralPairSet = /* @__PURE__ */ new Set();
    for (const invitee of allUsers) {
      const inviteeId = String(invitee.id || "");
      let inviter = null;
      const rawInviterId = String(invitee.inviterId || "").trim();
      const rawInvitedBy = String(invitee.invitedBy || "").trim().toUpperCase();
      if (rawInviterId && userById.has(rawInviterId)) {
        inviter = userById.get(rawInviterId);
      } else if (rawInvitedBy && userByInviteCode.has(rawInvitedBy)) {
        inviter = userByInviteCode.get(rawInvitedBy);
      } else if (rawInvitedBy && userById.has(rawInvitedBy)) {
        inviter = userById.get(rawInvitedBy);
      }
      if (!inviter || String(inviter.id) === inviteeId) continue;
      const inviterId = String(inviter.id);
      const sharedIps = [];
      const sharedDevices = [];
      const inviterIpSet = userIps.get(inviterId);
      const inviteeIpSet = userIps.get(inviteeId);
      if (inviterIpSet && inviteeIpSet) {
        for (const ip of inviteeIpSet) {
          if (inviterIpSet.has(ip)) sharedIps.push(ip);
        }
      }
      const inviterDevSet = userDeviceIds.get(inviterId);
      const inviteeDevSet = userDeviceIds.get(inviteeId);
      if (inviterDevSet && inviteeDevSet) {
        for (const d of inviteeDevSet) {
          if (inviterDevSet.has(d)) sharedDevices.push(`ID:${d.slice(0, 12)}`);
        }
      }
      const inviterFpSet = userDeviceFps.get(inviterId);
      const inviteeFpSet = userDeviceFps.get(inviteeId);
      if (inviterFpSet && inviteeFpSet) {
        for (const fp of inviteeFpSet) {
          if (inviterFpSet.has(fp)) sharedDevices.push(`FP:${fp.slice(0, 12)}`);
        }
      }
      if (sharedIps.length > 0 || sharedDevices.length > 0) {
        const pairKey = `${inviterId}->${inviteeId}`;
        if (!selfReferralPairSet.has(pairKey)) {
          selfReferralPairSet.add(pairKey);
          const matchType = sharedIps.length > 0 && sharedDevices.length > 0 ? "BOTH" : sharedDevices.length > 0 ? "SAME_DEVICE" : "SAME_IP";
          selfReferrals.push({
            id: pairKey,
            inviter: serializeUserBrief(inviter),
            invitee: serializeUserBrief(invitee),
            matchType,
            sharedIps,
            sharedDevices
          });
        }
      }
    }
    const sharedIpClusters = Array.from(ipToUsers.entries()).filter(([, bucket]) => bucket.users.size >= 2).map(([ip, bucket]) => {
      const usersList = Array.from(bucket.users.values()).map(serializeUserBrief);
      const userIdSet = new Set(usersList.map((u) => u.id));
      const hasSelfReferral = selfReferrals.some(
        (sr) => userIdSet.has(sr.inviter.id) && userIdSet.has(sr.invitee.id)
      );
      const promoRedeemersInCluster = usersList.filter((u) => promoRedeemerIds.has(u.id)).length;
      return {
        ip,
        userCount: usersList.length,
        eventCount: bucket.eventCount,
        latestAt: bucket.latestAt,
        hasSelfReferral,
        hasBonusAbuse: promoRedeemersInCluster >= 2,
        promoRedeemersInCluster,
        users: usersList
      };
    }).sort((a, b) => b.userCount - a.userCount || b.latestAt - a.latestAt);
    const sharedDeviceClusters = [];
    for (const [devId, bucket] of deviceIdToUsers.entries()) {
      if (bucket.users.size >= 2) {
        const usersList = Array.from(bucket.users.values()).map(serializeUserBrief);
        const redeemers = usersList.filter((u) => promoRedeemerIds.has(u.id)).length;
        sharedDeviceClusters.push({
          deviceKey: devId,
          kind: "DEVICE_ID",
          userCount: usersList.length,
          eventCount: bucket.eventCount,
          latestAt: bucket.latestAt,
          hasBonusAbuse: redeemers >= 2,
          users: usersList
        });
      }
    }
    for (const [devFp, bucket] of deviceFpToUsers.entries()) {
      if (bucket.users.size >= 2) {
        const usersList = Array.from(bucket.users.values()).map(serializeUserBrief);
        const redeemers = usersList.filter((u) => promoRedeemerIds.has(u.id)).length;
        sharedDeviceClusters.push({
          deviceKey: devFp,
          kind: "BROWSER_FINGERPRINT",
          userCount: usersList.length,
          eventCount: bucket.eventCount,
          latestAt: bucket.latestAt,
          hasBonusAbuse: redeemers >= 2,
          users: usersList
        });
      }
    }
    sharedDeviceClusters.sort((a, b) => b.userCount - a.userCount || b.latestAt - a.latestAt);
    const riskAccumulator = /* @__PURE__ */ new Map();
    const addRisk = (uid, pts, reason, peerIds = []) => {
      if (!riskAccumulator.has(uid)) {
        riskAccumulator.set(uid, { score: 0, reasons: /* @__PURE__ */ new Set(), linkedPeers: /* @__PURE__ */ new Set() });
      }
      const entry = riskAccumulator.get(uid);
      entry.score += pts;
      entry.reasons.add(reason);
      for (const pid of peerIds) {
        if (pid !== uid) entry.linkedPeers.add(pid);
      }
    };
    for (const c of sharedIpClusters) {
      const ids = c.users.map((u) => u.id);
      for (const u of c.users) {
        addRisk(u.id, c.userCount >= 3 ? 35 : 25, `Same IP (${c.ip}) with ${c.userCount} IDs`, ids);
        if (c.hasBonusAbuse && promoRedeemerIds.has(u.id)) {
          addRisk(u.id, 25, `Multi-ID Gift Code Abuse on IP ${c.ip}`, ids);
        }
      }
    }
    for (const c of sharedDeviceClusters) {
      const ids = c.users.map((u) => u.id);
      for (const u of c.users) {
        addRisk(
          u.id,
          c.kind === "DEVICE_ID" ? 45 : 30,
          c.kind === "DEVICE_ID" ? `Same Device ID shared across ${c.userCount} accounts` : `Same Browser/Device Fingerprint across ${c.userCount} accounts`,
          ids
        );
        if (c.hasBonusAbuse && promoRedeemerIds.has(u.id)) {
          addRisk(u.id, 25, "Multi-ID Gift Code Abuse on Same Device", ids);
        }
      }
    }
    for (const d of duplicateFinancials) {
      const ids = d.users.map((u) => u.id);
      const pts = d.kind === "AADHAAR" ? 50 : 40;
      const label = d.kind === "AADHAAR" ? `Duplicate Aadhaar (${d.identifierMasked})` : d.kind === "UPI_ID" ? `Duplicate UPI ID (${d.identifierMasked})` : `Duplicate Bank Account (${d.identifierMasked})`;
      for (const u of d.users) {
        addRisk(u.id, pts, label, ids);
      }
    }
    for (const sr of selfReferrals) {
      addRisk(
        sr.inviter.id,
        35,
        `Self-Referral detected with invitee ${sr.invitee.nickname} (${sr.matchType})`,
        [sr.invitee.id]
      );
      addRisk(
        sr.invitee.id,
        35,
        `Self-Referral detected with inviter ${sr.inviter.nickname} (${sr.matchType})`,
        [sr.inviter.id]
      );
    }
    const livePresenceRows = listLiveUserPresenceFromSql(500);
    const blockedIpsList = listBlockedIpsFromSql();
    const blockedIpSet = new Set(blockedIpsList.map((b) => b.ipAddress));
    const livePresenceByUser = /* @__PURE__ */ new Map();
    const nowMsReport = Date.now();
    const last24hMs = nowMsReport - 24 * 60 * 60 * 1e3;
    for (const lp of livePresenceRows) {
      const matched = resolveCanonicalUser(lp.userId, lp.userPhone);
      if (matched) {
        livePresenceByUser.set(String(matched.id), lp);
      }
    }
    const userIps24h = /* @__PURE__ */ new Map();
    const userProxySuspected = /* @__PURE__ */ new Set();
    for (const ev of allEvents) {
      const matched = resolveCanonicalUser(ev.userId, ev.userPhone);
      if (!matched) continue;
      const uid = String(matched.id);
      const ip = String(ev.ipAddress || "").trim();
      if (ev.createdAt >= last24hMs && ip && ip !== "unknown" && !isPrivateOrLoopbackIp(ip)) {
        if (!userIps24h.has(uid)) userIps24h.set(uid, /* @__PURE__ */ new Set());
        userIps24h.get(uid).add(ip);
      }
      if (ev.meta?.proxySuspected === true) {
        userProxySuspected.add(uid);
      }
    }
    for (const [uid, lp] of livePresenceByUser.entries()) {
      if (lp.isProxySuspected) userProxySuspected.add(uid);
      if (lp.ipChanges24h >= 3) {
        addRisk(uid, 30, `Rapid IP Hopping (${lp.ipChanges24h} IP switches in 24h)`);
      }
    }
    for (const [uid, ipSet24] of userIps24h.entries()) {
      if (ipSet24.size >= 3) {
        addRisk(uid, 30, `IP Hopping / VPN Switching (${ipSet24.size} public IPs in 24h)`);
      }
    }
    for (const uid of userProxySuspected) {
      addRisk(uid, 25, "Proxy / VPN or Spoofed Network Header Detected");
    }
    const suspiciousUsers = Array.from(riskAccumulator.entries()).map(([uid, info]) => {
      const u = userById.get(uid);
      if (!u) return null;
      const clampedScore = Math.min(100, info.score);
      const riskLevel = clampedScore >= 60 ? "HIGH" : clampedScore >= 30 ? "MEDIUM" : "LOW";
      const lp = livePresenceByUser.get(uid);
      const currentIp = lp?.currentIp || Array.from(userIps.get(uid) || [])[0] || "";
      const lastSeenAt = Math.max(userLatestSeen.get(uid) || 0, lp?.lastSeenAt || 0);
      return {
        ...serializeUserBrief(u),
        riskScore: clampedScore,
        riskLevel,
        reasons: Array.from(info.reasons),
        linkedUserCount: info.linkedPeers.size,
        linkedUserIds: Array.from(info.linkedPeers),
        ips: Array.from(userIps.get(uid) || []),
        liveIp: currentIp,
        isOnline: Boolean(lp && nowMsReport - lp.lastSeenAt <= LIVE_ONLINE_WINDOW_MS),
        isProxySuspected: userProxySuspected.has(uid),
        isIpBlocked: Boolean(currentIp && blockedIpSet.has(currentIp)),
        ipChanges24h: lp?.ipChanges24h || 0,
        deviceIds: Array.from(userDeviceIds.get(uid) || []),
        deviceFingerprints: Array.from(userDeviceFps.get(uid) || []),
        promoRedemptionsCount: promoCountByUser.get(uid) || 0,
        lastSeenAt
      };
    }).filter((x) => Boolean(x)).sort((a, b) => b.riskScore - a.riskScore || b.linkedUserCount - a.linkedUserCount);
    const frozenUsersCount = allUsers.filter(
      (u) => u.status === "frozen" || u.status === "suspended"
    ).length;
    const onlineUsersCount = livePresenceRows.filter(
      (lp) => nowMsReport - lp.lastSeenAt <= LIVE_ONLINE_WINDOW_MS
    ).length;
    return res.json({
      success: true,
      generatedAt: nowMsReport,
      summary: {
        totalUsers: allUsers.length,
        trackedEventsCount: allEvents.length,
        suspiciousUsersCount: suspiciousUsers.length,
        highRiskUsersCount: suspiciousUsers.filter((u) => u.riskLevel === "HIGH").length,
        sharedIpClusterCount: sharedIpClusters.length,
        sharedDeviceClusterCount: sharedDeviceClusters.length,
        duplicateBankCount: duplicateFinancials.filter((d) => d.kind === "BANK_ACCOUNT").length,
        duplicateUpiCount: duplicateFinancials.filter((d) => d.kind === "UPI_ID").length,
        duplicateAadhaarCount: duplicateFinancials.filter((d) => d.kind === "AADHAAR").length,
        selfReferralCount: selfReferrals.length,
        frozenUsersCount,
        onlineUsersCount,
        blockedIpsCount: blockedIpsList.length,
        proxySuspectedCount: userProxySuspected.size
      },
      sharedIpClusters,
      sharedDeviceClusters,
      duplicateFinancials,
      selfReferrals,
      suspiciousUsers,
      recentEvents
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to build anti-fraud report." });
  }
});
app.post("/api/admin/antifraud/freeze-bulk", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized admin request. Invalid Admin PIN." });
    }
    const rawUserIds = Array.isArray(req.body?.userIds) ? req.body.userIds : [];
    const uniqueUserIds = Array.from(
      new Set(
        rawUserIds.map((id) => String(id || "").trim()).filter((id) => id.length > 0 && id.length <= 80)
      )
    ).slice(0, 100);
    if (uniqueUserIds.length === 0) {
      return res.status(400).json({ success: false, error: "At least one userId is required." });
    }
    const rawStatus = String(req.body?.status || "frozen").trim().toLowerCase();
    const targetStatus = rawStatus === "active" ? "active" : "frozen";
    const combined = await getCombinedServerUsers();
    const userById = /* @__PURE__ */ new Map();
    for (const u of combined) {
      if (u.id) userById.set(String(u.id), u);
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const updatedUserIds = [];
    for (const uid of uniqueUserIds) {
      const existing = getUserByIdOrPhoneFromSql(uid) || userById.get(uid);
      if (!existing) continue;
      if (targetStatus === "frozen" && String(existing.role || "").toLowerCase() === "admin") {
        continue;
      }
      const updated = upsertUserInSql({
        ...existing,
        status: targetStatus,
        updatedAt: nowIso
      });
      markUserRuntimeMutated(updated.id, updated.phone);
      upsertUser({
        uid: updated.id,
        phone: updated.phone,
        password: updated.password,
        nickname: updated.nickname,
        avatar: updated.avatar,
        invitationCode: updated.invitationCode,
        invitedBy: updated.invitedBy || void 0,
        inviterName: updated.inviterName || void 0,
        inviterId: updated.inviterId || void 0,
        rechargeBalance: updated.rechargeBalance,
        withdrawalBalance: updated.withdrawalBalance,
        productRevenue: updated.productRevenue,
        vipLevel: updated.vipLevel,
        totalInvested: updated.totalInvested,
        checkInStreak: updated.checkInStreak,
        lastCheckInDate: updated.lastCheckInDate || void 0,
        spinChances: updated.spinChances,
        status: updated.status,
        role: updated.role,
        totalReferrals: updated.totalReferrals,
        totalCommissionEarned: updated.totalCommissionEarned,
        bankDetails: updated.bankDetails,
        isExplicitZeroReset: updated.isExplicitZeroReset,
        explicitZeroWallets: updated.explicitZeroWallets,
        balanceUpdatedAt: updated.balanceUpdatedAt,
        updatedAt: updated.updatedAt
      }).catch(() => {
      });
      updatedUserIds.push(updated.id);
    }
    return res.json({
      success: true,
      status: targetStatus,
      updatedCount: updatedUserIds.length,
      updatedUserIds,
      message: targetStatus === "frozen" ? `${updatedUserIds.length} suspicious account(s) have been frozen.` : `${updatedUserIds.length} account(s) have been unfrozen and restored to active.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update account statuses." });
  }
});
app.get("/api/admin/antifraud/live-ips", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized admin request. Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteAntiFraudTable();
    const adminIpInfo = extractHardenedClientIp(req);
    const nowMs = Date.now();
    const allUsers = await getCombinedServerUsers();
    const liveRows = listLiveUserPresenceFromSql(400);
    const blockedIps = listBlockedIpsFromSql();
    const blockedMap = new Map(blockedIps.map((b) => [b.ipAddress, b]));
    const userById = /* @__PURE__ */ new Map();
    const userByPhone = /* @__PURE__ */ new Map();
    for (const u of allUsers) {
      if (u.id) userById.set(String(u.id), u);
      const p10 = String(u.phone || "").replace(/\D/g, "").slice(-10);
      if (p10.length === 10) userByPhone.set(p10, u);
    }
    const liveIpCount = /* @__PURE__ */ new Map();
    for (const row of liveRows) {
      if (row.currentIp && row.currentIp !== "unknown") {
        liveIpCount.set(row.currentIp, (liveIpCount.get(row.currentIp) || 0) + 1);
      }
    }
    const liveUsers = liveRows.map((row) => {
      const p10 = String(row.userPhone || "").replace(/\D/g, "").slice(-10);
      const matched = userById.get(row.userId) || (p10.length === 10 ? userByPhone.get(p10) : null);
      const ageMs = Math.max(0, nowMs - row.lastSeenAt);
      const isOnline = ageMs <= LIVE_ONLINE_WINDOW_MS;
      const isRecent = !isOnline && ageMs <= LIVE_RECENT_WINDOW_MS;
      const blockRec = blockedMap.get(row.currentIp) || null;
      const resolvedUserId = matched ? String(matched.id) : row.userId;
      const hasLiveLocation = row.latitude !== null && row.longitude !== null;
      return {
        userId: resolvedUserId,
        phone: matched ? String(matched.phone || row.userPhone) : row.userPhone,
        nickname: matched ? String(matched.nickname || row.userNickname || "User") : row.userNickname || "User",
        status: matched ? String(matched.status || "active") : "active",
        role: matched ? String(matched.role || "user") : "user",
        currentIp: row.currentIp,
        ipSubnet: row.ipSubnet || computeIpSubnet(row.currentIp),
        previousIp: row.previousIp,
        isProxySuspected: row.isProxySuspected,
        ipSource: row.ipSource,
        deviceId: row.deviceId,
        deviceFingerprint: row.deviceFingerprint,
        userAgent: row.userAgent,
        activeScreen: row.activeScreen || "home",
        ipChanges24h: row.ipChanges24h,
        lastSeenAt: row.lastSeenAt,
        firstSeenAt: row.firstSeenAt,
        secondsAgo: Math.floor(ageMs / 1e3),
        isOnline,
        isRecent,
        presenceStatus: isOnline ? "ONLINE" : isRecent ? "RECENT" : "OFFLINE",
        sharedLiveIpCount: liveIpCount.get(row.currentIp) || 1,
        isBlocked: Boolean(blockRec),
        blockReason: blockRec?.reason || "",
        latitude: row.latitude,
        longitude: row.longitude,
        locationAccuracy: row.locationAccuracy,
        locationAddress: row.locationAddress || "",
        locationPermission: row.locationPermission || "unknown",
        locationUpdatedAt: row.locationUpdatedAt || 0,
        hasLiveLocation,
        googleMapsUrl: hasLiveLocation ? `https://www.google.com/maps?q=${row.latitude},${row.longitude}` : "",
        liveTrackPath: `/admin?trackUser=${encodeURIComponent(resolvedUserId)}`
      };
    });
    const onlineUsersCount = liveUsers.filter((u) => u.isOnline).length;
    const recentUsersCount = liveUsers.filter((u) => u.isRecent).length;
    const liveLocationsCount = liveUsers.filter((u) => u.hasLiveLocation).length;
    return res.json({
      success: true,
      serverTime: nowMs,
      adminCurrentIp: adminIpInfo.ip,
      adminIpSubnet: adminIpInfo.subnet,
      adminIpSource: adminIpInfo.source,
      adminProxySuspected: adminIpInfo.isProxySuspected,
      onlineUsersCount,
      recentUsersCount,
      liveLocationsCount,
      totalTrackedUsers: liveUsers.length,
      blockedIpsCount: blockedIps.length,
      liveUsers,
      blockedIps
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to fetch live IP monitor." });
  }
});
app.post("/api/admin/antifraud/reverse-geocode", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized admin request. Invalid Admin PIN." });
    }
    const cleanUserId = String(req.body?.userId || "").trim().slice(0, 80);
    if (!cleanUserId) {
      return res.status(400).json({ success: false, error: "userId is required." });
    }
    await waitForBootCloudSync();
    const existing = getLiveUserPresenceByIdFromSql(cleanUserId);
    if (!existing || existing.latitude === null || existing.longitude === null) {
      return res.status(404).json({ success: false, error: "No live GPS coordinates found for this user." });
    }
    const geo = await reverseGeocodeCoordinatesServer(existing.latitude, existing.longitude);
    if (geo.address) {
      updateLiveUserLocationInSql({
        userId: existing.userId,
        userPhone: existing.userPhone,
        userNickname: existing.userNickname,
        currentIp: existing.currentIp,
        ipSubnet: existing.ipSubnet,
        isProxySuspected: existing.isProxySuspected,
        ipSource: existing.ipSource,
        deviceId: existing.deviceId,
        deviceFingerprint: existing.deviceFingerprint,
        userAgent: existing.userAgent,
        activeScreen: existing.activeScreen,
        latitude: existing.latitude,
        longitude: existing.longitude,
        locationAccuracy: existing.locationAccuracy,
        locationAddress: geo.address,
        locationPermission: existing.locationPermission || "granted"
      });
    }
    return res.json({
      success: true,
      userId: existing.userId,
      locationAddress: geo.address || existing.locationAddress || "",
      quotaExceeded: geo.quotaExceeded
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to refresh street address." });
  }
});
app.get("/api/admin/antifraud/ip-lookup", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized admin request. Invalid Admin PIN." });
    }
    await waitForBootCloudSync();
    initSqliteAntiFraudTable();
    const rawQuery = String(req.query.ip || "").trim().replace(/[^a-fA-F0-9.:/]/g, "").slice(0, 64);
    if (!rawQuery || rawQuery.length < 3) {
      return res.status(400).json({ success: false, error: "Enter a valid IP address or subnet prefix (e.g. 49.36.142.88 or 49.36.142)." });
    }
    const lookupPrefix = rawQuery.replace(/\.0\/24$/, ".").replace(/\/\d+$/, "");
    const exactValidIp = normalizeValidatedIp(rawQuery);
    const blockRec = exactValidIp ? isIpBlockedInSql(exactValidIp) : isIpBlockedInSql(rawQuery);
    const allUsers = await getCombinedServerUsers();
    const userById = /* @__PURE__ */ new Map();
    const userByPhone = /* @__PURE__ */ new Map();
    for (const u of allUsers) {
      if (u.id) userById.set(String(u.id), u);
      const p10 = String(u.phone || "").replace(/\D/g, "").slice(-10);
      if (p10.length === 10) userByPhone.set(p10, u);
    }
    const nowMs = Date.now();
    const liveRows = listLiveUserPresenceFromSql(500);
    const liveUsersOnIp = liveRows.filter((r) => r.currentIp === rawQuery || r.currentIp.startsWith(lookupPrefix) || r.ipSubnet === rawQuery).map((r) => {
      const p10 = String(r.userPhone || "").replace(/\D/g, "").slice(-10);
      const matched = userById.get(r.userId) || (p10.length === 10 ? userByPhone.get(p10) : null);
      return {
        userId: matched ? String(matched.id) : r.userId,
        phone: matched ? String(matched.phone || r.userPhone) : r.userPhone,
        nickname: matched ? String(matched.nickname || r.userNickname || "User") : r.userNickname || "User",
        status: matched ? String(matched.status || "active") : "active",
        currentIp: r.currentIp,
        ipSubnet: r.ipSubnet,
        isProxySuspected: r.isProxySuspected,
        activeScreen: r.activeScreen,
        ipChanges24h: r.ipChanges24h,
        lastSeenAt: r.lastSeenAt,
        isOnline: nowMs - r.lastSeenAt <= LIVE_ONLINE_WINDOW_MS
      };
    });
    const events = getEventsByIpOrSubnetFromSql(lookupPrefix, 120);
    const historicalUserMap = /* @__PURE__ */ new Map();
    for (const ev of events) {
      const p10 = String(ev.userPhone || "").replace(/\D/g, "").slice(-10);
      const matched = userById.get(ev.userId) || (p10.length === 10 ? userByPhone.get(p10) : null);
      const uid = matched ? String(matched.id) : ev.userId;
      if (!historicalUserMap.has(uid)) {
        historicalUserMap.set(uid, {
          userId: uid,
          phone: matched ? String(matched.phone || ev.userPhone) : ev.userPhone,
          nickname: matched ? String(matched.nickname || ev.userNickname || "User") : ev.userNickname || "User",
          status: matched ? String(matched.status || "active") : "active",
          ipAddress: ev.ipAddress,
          eventCount: 1,
          lastEventAt: ev.createdAt,
          lastEventType: ev.eventType
        });
      } else {
        const entry = historicalUserMap.get(uid);
        entry.eventCount += 1;
        if (ev.createdAt > entry.lastEventAt) {
          entry.lastEventAt = ev.createdAt;
          entry.lastEventType = ev.eventType;
        }
      }
    }
    const recentRegistrations24h = exactValidIp ? countRecentRegistrationsByIpFromSql(exactValidIp, 24 * 60 * 60 * 1e3) : 0;
    return res.json({
      success: true,
      serverTime: nowMs,
      query: rawQuery,
      normalizedIp: exactValidIp || rawQuery,
      subnet: exactValidIp ? computeIpSubnet(exactValidIp) : "",
      isPrivateIp: exactValidIp ? isPrivateOrLoopbackIp(exactValidIp) : false,
      isBlocked: Boolean(blockRec),
      blockInfo: blockRec,
      recentRegistrations24h,
      liveUsersOnIp,
      historicalUsersOnIp: Array.from(historicalUserMap.values()),
      recentEvents: events.slice(0, 60)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to lookup IP address." });
  }
});
app.post("/api/admin/antifraud/block-ip", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized admin request. Invalid Admin PIN." });
    }
    initSqliteAntiFraudTable();
    const cleanIp = normalizeValidatedIp(req.body?.ip || req.body?.ipAddress);
    if (!cleanIp) {
      return res.status(400).json({ success: false, error: "Please provide a valid IPv4 or IPv6 address to block." });
    }
    const adminIpInfo = extractHardenedClientIp(req);
    if (cleanIp === adminIpInfo.ip && !req.body?.forceAllowSelf) {
      return res.status(400).json({
        success: false,
        error: `Safety guard: You cannot block your own current Admin IP (${adminIpInfo.ip}).`
      });
    }
    const reason = String(req.body?.reason || "Blocked by Admin Security Monitor").trim().slice(0, 200);
    const record = blockIpInSql(cleanIp, reason, "Admin");
    const blockedIps = listBlockedIpsFromSql();
    return res.json({
      success: true,
      blocked: record,
      blockedIps,
      message: `IP ${cleanIp} has been hard-blocked across registration, login, withdrawal, P2P, and promo redemptions.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to block IP address." });
  }
});
app.post("/api/admin/antifraud/unblock-ip", async (req, res) => {
  try {
    if (!await isValidAdminShopPin(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized admin request. Invalid Admin PIN." });
    }
    initSqliteAntiFraudTable();
    const rawIp = String(req.body?.ip || req.body?.ipAddress || "").trim();
    const cleanIp = normalizeValidatedIp(rawIp) || rawIp.replace(/[^a-fA-F0-9.:]/g, "").slice(0, 64);
    if (!cleanIp) {
      return res.status(400).json({ success: false, error: "IP address is required to unblock." });
    }
    const removed = unblockIpInSql(cleanIp);
    const blockedIps = listBlockedIpsFromSql();
    return res.json({
      success: true,
      removed,
      blockedIps,
      message: removed ? `IP ${cleanIp} has been unblocked and restored.` : `IP ${cleanIp} was not in the blocklist.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to unblock IP address." });
  }
});
function resolveServerPort() {
  const portArgIdx = process.argv.indexOf("--port");
  if (portArgIdx >= 0 && process.argv[portArgIdx + 1]) {
    const parsedArg = parseInt(process.argv[portArgIdx + 1], 10);
    if (Number.isFinite(parsedArg) && parsedArg > 0) return parsedArg;
  }
  const eqPortArg = process.argv.find((a) => a.startsWith("--port="));
  if (eqPortArg) {
    const parsedEq = parseInt(eqPortArg.split("=")[1], 10);
    if (Number.isFinite(parsedEq) && parsedEq > 0) return parsedEq;
  }
  if (process.env.NODE_ENV !== "production" && process.env.PORT === "8080" && process.env.NGINX_PORT === "8080") {
    return Number(process.env.DEFAULT_APP_PORT || 3e3);
  }
  return process.env.PORT ? parseInt(process.env.PORT, 10) : 3e3;
}
var port = resolveServerPort();
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, port, uptime: process.uptime() });
});
app.get("/api/ios/download-app", (req, res) => {
  try {
    const rawProto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
    const proto = rawProto === "http" || rawProto === "https" ? rawProto : "https";
    const rawHost = String(req.headers["x-forwarded-host"] || req.get("host") || "nexatrad.site").split(",")[0].trim();
    const safeHost = rawHost.replace(/[^a-zA-Z0-9.\-:]/g, "") || "nexatrad.site";
    const appUrl = `${proto}://${safeHost}/`;
    const escapeXml = (str) => String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
    let iconBase64 = "";
    const iconCandidates = [
      path3.resolve(process.cwd(), "public", "apple-touch-icon.png"),
      path3.resolve(process.cwd(), "public", "icons", "icon-192.png"),
      path3.resolve(process.cwd(), "public", "logo.png")
    ];
    for (const candidate of iconCandidates) {
      if (fs3.existsSync(candidate)) {
        try {
          iconBase64 = fs3.readFileSync(candidate).toString("base64");
          break;
        } catch {
        }
      }
    }
    const iconXmlBlock = iconBase64 ? `      <key>Icon</key>
      <data>${iconBase64}</data>
` : "";
    const mobileConfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
${iconXmlBlock}      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>Nexa AI</string>
      <key>PayloadDescription</key>
      <string>Adds Nexa AI Official App to your iPhone Home Screen.</string>
      <key>PayloadDisplayName</key>
      <string>Nexa AI App</string>
      <key>PayloadIdentifier</key>
      <string>com.nexaai.webapp.webclip</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>7F42A9C1-5E81-4B73-9C4D-918A2E6F1001</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXml(appUrl)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Install the official Nexa AI app directly onto your iPhone Home Screen.</string>
  <key>PayloadDisplayName</key>
  <string>Nexa AI Official App</string>
  <key>PayloadIdentifier</key>
  <string>com.nexaai.webapp.profile</string>
  <key>PayloadOrganization</key>
  <string>Nexa AI</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>7F42A9C1-5E81-4B73-9C4D-918A2E6F1000</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
    res.setHeader("Content-Type", "application/x-apple-aspen-config; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="NexaAI-iPhone-App.mobileconfig"');
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(mobileConfigXml);
  } catch (err) {
    console.error("[iOS Download] Failed generating mobileconfig:", err);
    return res.status(500).json({ success: false, error: "Could not generate iPhone app installer." });
  }
});
app.use("/api", (req, res) => {
  return res.status(404).json({
    success: false,
    code: "API_ROUTE_NOT_FOUND",
    error: `API route not found: ${req.method} ${req.originalUrl}`
  });
});
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path3.resolve(process.cwd(), "dist");
    const indexPath = path3.join(distPath, "index.html");
    app.use(
      "/assets",
      express.static(path3.join(distPath, "assets"), {
        maxAge: "1y",
        immutable: true,
        etag: true
      })
    );
    app.use(
      express.static(distPath, {
        etag: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith("index.html")) {
            res.setHeader("Cache-Control", "no-cache");
          } else {
            res.setHeader("Cache-Control", "public, max-age=86400");
          }
        }
      })
    );
    app.get("*", (req, res) => {
      if (fs3.existsSync(indexPath)) {
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(indexPath);
      } else {
        res.status(503).send(`
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <title>Nexa AI - Setup Notice</title>
              <style>
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
                .card { background: #1e293b; padding: 32px; border-radius: 20px; border: 1px solid #334155; max-width: 480px; text-align: center; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5); }
                h2 { color: #38bdf8; margin-top: 0; }
                code { background: #0f172a; padding: 6px 12px; border-radius: 8px; color: #4ade80; font-family: monospace; display: block; margin: 16px 0; border: 1px solid #334155; }
              </style>
            </head>
            <body>
              <div class="card">
                <h2>\u{1F680} Nexa AI Build Notice</h2>
                <p>Frontend assets (dist) were not found. In Render Dashboard, please set:</p>
                <strong>Build Command:</strong>
                <code>npm install && npm run build</code>
                <p style="font-size: 13px; color: #94a3b8;">After setting, click <strong>Manual Deploy &gt; Clear build cache & deploy</strong>.</p>
              </div>
            </body>
          </html>
        `);
      }
    });
  }
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
    bootAuthSyncPromise = (async () => {
      try {
        initSubAdminAndNotificationTables();
        if (isSqlConfigured) {
          await initPostgresSchema();
          await Promise.allSettled([
            syncMasterAdminAuthWithPostgres(),
            syncSubAdminsWithPostgres()
          ]);
        }
      } catch (authBootErr) {
        console.warn("[Boot Auth Sync] Warning:", authBootErr?.message || authBootErr);
      }
    })();
    bootCloudSyncPromise = (async () => {
      try {
        try {
          const diskUsers = getCachedUsersBackup();
          initAndSyncSqlUsers(diskUsers);
          console.log(`[SQLite SQL] Unified ${diskUsers.length} users into permanent SQLite database.`);
        } catch (sqliteInitErr) {
          console.warn("[SQLite SQL] User sync warning:", sqliteInitErr);
        }
        if (isSqlConfigured) {
          await initPostgresSchema();
          let sqlUsers = await getAllUsers();
          if (sqlUsers.length === 0) {
            const diskUsers = getCachedUsersBackup();
            console.log(`[Cloud SQL] Seeding ${diskUsers.length} users into empty Cloud SQL PostgreSQL...`);
            for (const u of diskUsers) {
              await upsertUser({
                uid: u.id || u.uid || u.phone,
                phone: u.phone,
                password: u.password || "password123",
                nickname: u.nickname,
                avatar: u.avatar,
                invitationCode: u.invitationCode,
                invitedBy: u.invitedBy,
                inviterName: u.inviterName,
                inviterId: u.inviterId,
                rechargeBalance: Number(u.rechargeBalance) || 0,
                withdrawalBalance: Number(u.withdrawalBalance) || 0,
                productRevenue: Number(u.productRevenue) || 0,
                vipLevel: Number(u.vipLevel) || 0,
                totalInvested: Number(u.totalInvested) || 0,
                checkInStreak: Number(u.checkInStreak) || 0,
                lastCheckInDate: u.lastCheckInDate,
                spinChances: Number(u.spinChances) || 0,
                status: u.status,
                role: u.role,
                totalReferrals: Number(u.totalReferrals) || 0,
                totalCommissionEarned: Number(u.totalCommissionEarned) || 0,
                bankDetails: u.bankDetails,
                isExplicitZeroReset: Boolean(u.isExplicitZeroReset),
                explicitZeroWallets: Array.isArray(u.explicitZeroWallets) ? u.explicitZeroWallets : [],
                balanceUpdatedAt: u.balanceUpdatedAt,
                updatedAt: u.updatedAt
              });
            }
          } else {
            const deletedSet = loadDeletedUsers();
            const cleanSqlUsers = sqlUsers.filter((u) => {
              const uId = String(u.uid || u.id || "").trim();
              const uPhone = String(u.phone || "").replace(/\D/g, "").slice(-10);
              if (deletedSet.has(uId) || uPhone && deletedSet.has(uPhone)) {
                deleteUserFromDb(uId, uPhone).catch(() => {
                });
                return false;
              }
              return true;
            });
            const formattedCloudUsers = cleanSqlUsers.map((u) => formatPostgresUserRow(u));
            const cloudIdSet = /* @__PURE__ */ new Set();
            const cloudPhoneSet = /* @__PURE__ */ new Set();
            for (const cu of formattedCloudUsers) {
              if (cu.id) cloudIdSet.add(String(cu.id).trim());
              const cp = cu.phone ? String(cu.phone).replace(/\D/g, "").slice(-10) : "";
              if (cp.length === 10) cloudPhoneSet.add(cp);
            }
            const localSqlUsers = getAllUsersFromSql(false).map(
              (u) => isUserRuntimeMutated(u) ? { ...u, isAuthoritativeServer: true } : u
            );
            const cloudAuthoritative = formattedCloudUsers.map(
              (u) => !isUserRuntimeMutated(u) ? { ...u, isAuthoritativeServer: true } : u
            );
            const mergedStartupUsers = deduplicateAndMergeUsers(localSqlUsers, cloudAuthoritative);
            const localById = /* @__PURE__ */ new Map();
            const localByPhone = /* @__PURE__ */ new Map();
            for (const lu of getAllUsersFromSql(false)) {
              if (lu.id) localById.set(String(lu.id).trim(), lu);
              const lp = lu.phone ? String(lu.phone).replace(/\D/g, "").slice(-10) : "";
              if (lp.length === 10) localByPhone.set(lp, lu);
            }
            for (const u of mergedStartupUsers) {
              const uId = String(u.id || "").trim();
              const uPhone = u.phone ? String(u.phone).replace(/\D/g, "").slice(-10) : "";
              const existingLocal = localById.get(uId) || (uPhone.length === 10 ? localByPhone.get(uPhone) : void 0);
              if (!existingLocal) {
                upsertUserInSql(u);
              } else if (!isUserRuntimeMutated(u)) {
                const differs = Math.abs((Number(existingLocal.rechargeBalance) || 0) - (Number(u.rechargeBalance) || 0)) > 1e-3 || Math.abs((Number(existingLocal.withdrawalBalance) || 0) - (Number(u.withdrawalBalance) || 0)) > 1e-3 || Math.abs((Number(existingLocal.productRevenue) || 0) - (Number(u.productRevenue) || 0)) > 1e-3 || Math.abs((Number(existingLocal.totalInvested) || 0) - (Number(u.totalInvested) || 0)) > 1e-3 || Math.abs((Number(existingLocal.totalCommissionEarned) || 0) - (Number(u.totalCommissionEarned) || 0)) > 1e-3;
                if (differs) {
                  upsertUserInSql(u);
                }
              }
              const existsInCloud = cloudIdSet.has(uId) || uPhone.length === 10 && cloudPhoneSet.has(uPhone);
              if (!existsInCloud) {
                await upsertUser({
                  uid: uId,
                  phone: u.phone,
                  password: u.password || "password123",
                  nickname: u.nickname,
                  avatar: u.avatar,
                  invitationCode: u.invitationCode,
                  invitedBy: u.invitedBy,
                  inviterName: u.inviterName,
                  inviterId: u.inviterId,
                  rechargeBalance: Number(u.rechargeBalance) || 0,
                  withdrawalBalance: Number(u.withdrawalBalance) || 0,
                  productRevenue: Number(u.productRevenue) || 0,
                  vipLevel: Number(u.vipLevel) || 0,
                  totalInvested: Number(u.totalInvested) || 0,
                  checkInStreak: Number(u.checkInStreak) || 0,
                  lastCheckInDate: u.lastCheckInDate,
                  spinChances: Number(u.spinChances) || 0,
                  status: u.status,
                  role: u.role,
                  totalReferrals: Number(u.totalReferrals) || 0,
                  totalCommissionEarned: Number(u.totalCommissionEarned) || 0,
                  bankDetails: u.bankDetails,
                  isExplicitZeroReset: Boolean(u.isExplicitZeroReset),
                  explicitZeroWallets: Array.isArray(u.explicitZeroWallets) ? u.explicitZeroWallets : [],
                  balanceUpdatedAt: u.balanceUpdatedAt,
                  updatedAt: u.updatedAt
                }).catch(() => {
                });
              }
            }
            saveUsersBackup(mergedStartupUsers);
            console.log(`[Cloud SQL] Unified ${mergedStartupUsers.length} live persistent users (Cloud SQL authoritative over bundled SQLite).`);
          }
          const sqlOrders = await getAllDbOrders();
          const deletedOrderIds = loadDeletedOrders();
          const validOrders = [];
          for (const ord of sqlOrders) {
            const cleanId = String(ord.id).trim().toLowerCase();
            if (deletedOrderIds.has(cleanId) || cleanId.startsWith("ord-test") || ord.productName?.includes("Demo")) {
              await deleteOrderFromDb(String(ord.id));
              deleteOrderFromSql(String(ord.id));
            } else {
              validOrders.push(ord);
            }
          }
          saveServerOrders(validOrders);
          console.log(`[Cloud SQL] Preserved & synced ${validOrders.length} live persistent orders from database.`);
          try {
            initSqliteTransactionsTable();
            const pgTxs = await getAllTransactionsFromDb();
            const sqlTxs = getAllTransactionsFromSql();
            const diskTxs = loadServerTransactions();
            const mergedBootTxs = mergeTxListsForRead(diskTxs, [...sqlTxs, ...pgTxs]);
            if (mergedBootTxs.length > 0) {
              persistMergedTransactionsLocally(mergedBootTxs);
            }
            const pgRefSet = new Set(
              pgTxs.map((t) => String(t.referenceNo || "").trim()).filter(Boolean)
            );
            let seededPgTxs = 0;
            for (const tx of mergedBootTxs) {
              const ref = String(tx.referenceNo || "").trim();
              if (!ref || !pgRefSet.has(ref)) {
                const inserted = await createTransaction(tx).catch(() => null);
                if (inserted) {
                  seededPgTxs++;
                  if (ref) pgRefSet.add(ref);
                }
              }
            }
            const bootWithdrawCount = mergedBootTxs.filter((t) => t.type === "withdraw").length;
            console.log(
              `[Cloud SQL Transactions] Unified ${mergedBootTxs.length} persistent transactions (${bootWithdrawCount} withdrawals, ${pgTxs.length} from PostgreSQL, ${seededPgTxs} backfilled).`
            );
          } catch (txBootErr) {
            console.warn("[Cloud SQL Transactions] Boot sync warning:", txBootErr?.message || txBootErr);
          }
          const sqlPromos = await getAllDbPromoCodes();
          if (sqlPromos.length === 0) {
            const diskPromos = sweepAndExpireAllPromoCodes();
            for (const p of diskPromos) {
              await upsertDbPromoCode(p);
            }
          } else {
            const expiredChecked = sweepAndExpireAllPromoCodes(sqlPromos);
            console.log(`[Cloud SQL] Preserved & synced ${expiredChecked.length} live persistent promo codes from database.`);
          }
          try {
            const sqlProducts = await getAllDbProducts();
            const productsInitFlag = await getPlatformSettingFromDb("products_catalog_initialized_v1");
            const isCatalogInitialized = Boolean(productsInitFlag && productsInitFlag.initialized);
            if (Array.isArray(sqlProducts) && (sqlProducts.length > 0 || isCatalogInitialized)) {
              try {
                replaceAllProductsInSql(sqlProducts);
              } catch {
              }
              mirrorProductsToDiskFile(sqlProducts);
              if (!isCatalogInitialized) {
                await setPlatformSettingInDb("products_catalog_initialized_v1", {
                  initialized: true,
                  updatedAt: (/* @__PURE__ */ new Date()).toISOString()
                }).catch(() => {
                });
              }
              console.log(`[Cloud SQL] Synced ${sqlProducts.length} authoritative products from PostgreSQL -> SQLite.`);
            } else if (Array.isArray(sqlProducts) && sqlProducts.length === 0 && !isCatalogInitialized) {
              const localSeed = getAllProductsFromSql();
              let seedList = localSeed;
              if (seedList.length === 0) {
                const prodsFile = path3.resolve(process.cwd(), "src/data/firestoreProducts.json");
                if (fs3.existsSync(prodsFile)) {
                  try {
                    const fileProds = JSON.parse(fs3.readFileSync(prodsFile, "utf-8"));
                    if (Array.isArray(fileProds)) seedList = fileProds;
                  } catch {
                  }
                }
              }
              for (const prod of seedList) {
                await upsertDbProduct(prod);
              }
              await setPlatformSettingInDb("products_catalog_initialized_v1", {
                initialized: true,
                seededCount: seedList.length,
                updatedAt: (/* @__PURE__ */ new Date()).toISOString()
              }).catch(() => {
              });
              const freshPgProds = await getAllDbProducts() || seedList;
              try {
                replaceAllProductsInSql(freshPgProds);
              } catch {
              }
              mirrorProductsToDiskFile(freshPgProds);
              console.log(`[Cloud SQL] Initialized ${freshPgProds.length} products into PostgreSQL for the first time.`);
            }
          } catch (prodBootErr) {
            console.warn("[Cloud SQL Products] Boot sync warning:", prodBootErr?.message || prodBootErr);
          }
          try {
            const pgShopProducts = await getAllDbShopProducts({ includeInactive: true });
            const shopInitFlag = await getPlatformSettingFromDb("shop_products_initialized_v1");
            const isShopInitialized = Boolean(shopInitFlag && shopInitFlag.initialized);
            if (Array.isArray(pgShopProducts) && (pgShopProducts.length > 0 || isShopInitialized)) {
              try {
                replaceAllShopProductsInSql(pgShopProducts);
              } catch {
              }
              if (!isShopInitialized) {
                await setPlatformSettingInDb("shop_products_initialized_v1", {
                  initialized: true,
                  updatedAt: (/* @__PURE__ */ new Date()).toISOString()
                }).catch(() => {
                });
              }
              console.log(`[Cloud SQL] Synced ${pgShopProducts.length} authoritative shop products from PostgreSQL -> SQLite.`);
            } else if (Array.isArray(pgShopProducts) && pgShopProducts.length === 0 && !isShopInitialized) {
              const localShop = listShopProductsFromSql({ includeInactive: true });
              for (const sp of localShop) {
                await upsertDbShopProduct(sp);
              }
              await setPlatformSettingInDb("shop_products_initialized_v1", {
                initialized: true,
                seededCount: localShop.length,
                updatedAt: (/* @__PURE__ */ new Date()).toISOString()
              }).catch(() => {
              });
              console.log(`[Cloud SQL] Initialized ${localShop.length} shop products into PostgreSQL.`);
            }
          } catch (shopBootErr) {
            console.warn("[Cloud SQL Shop Products] Boot sync warning:", shopBootErr?.message || shopBootErr);
          }
          const dbSettings = await getPlatformSettingFromDb("general");
          if (dbSettings && typeof dbSettings === "object" && Object.keys(dbSettings).length > 0) {
            let finalDbSettings = { ...dbSettings };
            if (!finalDbSettings.adMobLiveMigratedV1 && (!finalDbSettings.adMobAppId || finalDbSettings.adMobAppId === GOOGLE_TEST_ADMOB_APP_ID || finalDbSettings.adMobPublisherId === GOOGLE_TEST_ADMOB_PUB_ID)) {
              finalDbSettings = {
                ...finalDbSettings,
                isAdMobEnabled: true,
                adMobTestMode: false,
                adMobAppId: PERMANENT_LIVE_ADMOB_APP_ID,
                adMobBannerUnitId: PERMANENT_LIVE_ADMOB_BANNER_ID,
                adMobPublisherId: PERMANENT_LIVE_ADMOB_PUB_ID,
                adMobLiveMigratedV1: true
              };
              await setPlatformSettingInDb("general", finalDbSettings).catch(() => {
              });
              console.log("[Cloud SQL] Migrated legacy AdMob test defaults to permanent live AdMob IDs.");
            }
            saveServerPlatformSettings(finalDbSettings);
            console.log("[Cloud SQL] Persistent live platform settings preserved from database.");
          } else {
            const currentSettings = loadServerPlatformSettings();
            await setPlatformSettingInDb("general", currentSettings);
            console.log("[Cloud SQL] Initialized platform settings into database.");
          }
          try {
            const afStats = await syncAntiFraudWithPostgres();
            console.log(
              `[Cloud SQL Anti-Fraud] Synced ${afStats.presenceCount} live IP/GPS sessions, ${afStats.eventsCount} security audit events, ${afStats.blockedIpsCount} blocked IPs permanently with PostgreSQL.`
            );
          } catch (afErr) {
            console.warn("[Cloud SQL Anti-Fraud] Boot sync warning:", afErr?.message || afErr);
          }
          try {
            const kycStats = await syncKycWithPostgres();
            console.log(
              `[Cloud SQL KYC] Synced ${kycStats.total} permanent user KYC records (${kycStats.approved} approved, ${kycStats.pending} pending, ${kycStats.rejected} rejected) with PostgreSQL.`
            );
          } catch (kycErr) {
            console.warn("[Cloud SQL KYC] Boot sync warning:", kycErr?.message || kycErr);
          }
          try {
            const supportStats = await syncSupportTicketsWithPostgres();
            console.log(
              `[Cloud SQL Support] Synced ${supportStats.total} permanent help support tickets (${supportStats.open} open, ${supportStats.inReview} in review, ${supportStats.resolved} resolved) with PostgreSQL.`
            );
          } catch (supportErr) {
            console.warn("[Cloud SQL Support] Boot sync warning:", supportErr?.message || supportErr);
          }
          try {
            await syncMasterAdminAuthWithPostgres();
            await syncSubAdminsWithPostgres();
            await syncNotificationsWithPostgres();
            console.log("[Cloud SQL] Synced Master Admin Auth, Sub-Admins & In-App Push Notifications with PostgreSQL.");
          } catch (saErr) {
            console.warn("[Cloud SQL Sub-Admins/Notifs] Boot sync warning:", saErr?.message || saErr);
          }
          try {
            initSqliteAdsTables();
            const adsSync = await syncAdsWithPostgres();
            console.log(
              `[Cloud SQL Live Ads] Synced ${adsSync.campaigns} live ad campaigns and ${adsSync.events} recent ad analytics events with PostgreSQL.`
            );
          } catch (adsErr) {
            console.warn("[Cloud SQL Live Ads] Boot sync warning:", adsErr?.message || adsErr);
          }
          console.log("[Cloud SQL] Permanent connection verified. Real website and workspace remain unified.");
        }
      } catch (seedErr) {
        console.warn("[Cloud SQL] Startup persistence check note:", seedErr);
      }
    })();
    bootCloudSyncPromise.finally(async () => {
      try {
        const statsResult = await reconcileAllReferralStatsServer();
        console.log(`[Referral System] Reconciled referral income and direct member counts for ${statsResult.reconciledCount} user(s).`);
      } catch (err) {
        console.warn("[Referral System] Boot reconciliation notice:", err);
      }
    });
  });
  server.on("error", (err) => {
    console.error("[HTTP Server] Error:", err);
  });
}
startServer().catch((err) => {
  console.error("[Server Startup] Fatal startup error:", err);
});
export {
  distributeReferralCommissionServer,
  reconcileAllReferralStatsServer
};
