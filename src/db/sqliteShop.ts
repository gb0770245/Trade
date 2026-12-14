import { getSqliteDb } from './sqliteOrders.ts';
import { initSqliteUsersTable, getUserByIdOrPhoneFromSql } from './sqliteUsers.ts';

export interface ShopProductRecord {
  id: string;
  name: string;
  description: string;
  category: string;
  priceInr: number;
  priceUsd: number;
  mrpInr: number;
  imageUrl: string;
  images: string[];
  stock: number;
  isActive: boolean;
  codEnabled: boolean;
  badge: string;
  createdAt: number;
  updatedAt: string;
}

export type ShopPaymentMethod = 'COD' | 'NEXA_BALANCE' | 'JADUPE';
export type ShopPaymentStatus = 'PENDING' | 'PAID' | 'COD_PENDING' | 'FAILED';
export type ShopOrderStatus =
  | 'PENDING_PAYMENT'
  | 'PLACED'
  | 'CONFIRMED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface ShopOrderItemRecord {
  productId: string;
  productName: string;
  productImage: string;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface ShopOrderRecord {
  id: string;
  userId: string;
  userPhone: string;
  userNickname: string;
  productId: string;
  productName: string;
  productImage: string;
  quantity: number;
  unitPriceInr: number;
  totalInr: number;
  totalUsd: number;
  items: ShopOrderItemRecord[];
  paymentMethod: ShopPaymentMethod;
  paymentStatus: ShopPaymentStatus;
  orderStatus: ShopOrderStatus;
  jadupeOrderId: string;
  utrNumber: string;
  walletSource: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPincode: string;
  adminNote: string;
  createdAt: number;
  updatedAt: string;
}

let shopTablesInitialized = false;

function mapRowToProduct(row: any): ShopProductRecord | null {
  if (!row) return null;
  const priceInr = Number(row.price_inr || 0);
  const priceUsd = Number(row.price_usd || Number((priceInr / 100).toFixed(2)));
  const fallbackImage = String(row.image_url || '').trim();
  let parsedImages: string[] = [];
  if (row.images_json) {
    try {
      const arr = JSON.parse(String(row.images_json));
      if (Array.isArray(arr)) {
        parsedImages = arr
          .map((x) => String(x || '').trim())
          .filter(Boolean)
          .slice(0, 8);
      }
    } catch {}
  }
  if (parsedImages.length === 0 && fallbackImage) {
    parsedImages = [fallbackImage];
  }
  const primaryImage = parsedImages[0] || fallbackImage;

  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    description: String(row.description || ''),
    category: String(row.category || 'General'),
    priceInr,
    priceUsd,
    mrpInr: Number(row.mrp_inr || 0),
    imageUrl: primaryImage,
    images: parsedImages,
    stock: Math.max(0, Math.floor(Number(row.stock || 0))),
    isActive: Number(row.is_active ?? 1) === 1,
    codEnabled: Number(row.cod_enabled ?? 1) === 1,
    badge: String(row.badge || ''),
    createdAt: Number(row.created_at || 0),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapRowToOrder(row: any): ShopOrderRecord | null {
  if (!row) return null;
  const fallbackQuantity = Math.max(1, Math.floor(Number(row.quantity || 1)));
  const fallbackUnitPrice = Number(row.unit_price_inr || 0);
  const fallbackTotalInr = Number(row.total_inr || 0);
  let parsedItems: ShopOrderItemRecord[] = [];
  if (row.items_json) {
    try {
      const arr = JSON.parse(String(row.items_json));
      if (Array.isArray(arr)) {
        parsedItems = arr
          .filter((it) => it && it.productId)
          .map((it) => ({
            productId: String(it.productId),
            productName: String(it.productName || ''),
            productImage: String(it.productImage || ''),
            quantity: Math.max(1, Math.floor(Number(it.quantity || 1))),
            unitPriceInr: Number(it.unitPriceInr || 0),
            lineTotalInr: Number(it.lineTotalInr || 0),
          }));
      }
    } catch {}
  }
  if (parsedItems.length === 0 && row.product_id) {
    parsedItems = [
      {
        productId: String(row.product_id || ''),
        productName: String(row.product_name || ''),
        productImage: String(row.product_image || ''),
        quantity: fallbackQuantity,
        unitPriceInr: fallbackUnitPrice,
        lineTotalInr: fallbackTotalInr,
      },
    ];
  }

  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    userPhone: String(row.user_phone || ''),
    userNickname: String(row.user_nickname || ''),
    productId: String(row.product_id || ''),
    productName: String(row.product_name || ''),
    productImage: String(row.product_image || ''),
    quantity: fallbackQuantity,
    unitPriceInr: fallbackUnitPrice,
    totalInr: fallbackTotalInr,
    totalUsd: Number(row.total_usd || 0),
    items: parsedItems,
    paymentMethod: (String(row.payment_method || 'COD').toUpperCase() as ShopPaymentMethod) || 'COD',
    paymentStatus:
      (String(row.payment_status || 'PENDING').toUpperCase() as ShopPaymentStatus) || 'PENDING',
    orderStatus: (String(row.order_status || 'PLACED').toUpperCase() as ShopOrderStatus) || 'PLACED',
    jadupeOrderId: String(row.jadupe_order_id || ''),
    utrNumber: String(row.utr_number || ''),
    walletSource: String(row.wallet_source || ''),
    shippingName: String(row.shipping_name || ''),
    shippingPhone: String(row.shipping_phone || ''),
    shippingAddress: String(row.shipping_address || ''),
    shippingCity: String(row.shipping_city || ''),
    shippingPincode: String(row.shipping_pincode || ''),
    adminNote: String(row.admin_note || ''),
    createdAt: Number(row.created_at || 0),
    updatedAt: String(row.updated_at || ''),
  };
}

export function initSqliteShopTables(): void {
  const db = getSqliteDb();
  if (shopTablesInitialized) return;
  db.exec(`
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
  // Idempotent migrations for existing SQLite databases
  try {
    db.exec("ALTER TABLE shop_products ADD COLUMN images_json TEXT DEFAULT ''");
  } catch {
    // Column already exists
  }
  try {
    db.exec("ALTER TABLE shop_orders ADD COLUMN items_json TEXT DEFAULT ''");
  } catch {
    // Column already exists
  }
  shopTablesInitialized = true;
}

export function listShopProductsFromSql(options?: { includeInactive?: boolean }): ShopProductRecord[] {
  initSqliteShopTables();
  const db = getSqliteDb();
  const rows = options?.includeInactive
    ? (db.prepare('SELECT * FROM shop_products ORDER BY created_at DESC').all() as any[])
    : (db
        .prepare('SELECT * FROM shop_products WHERE is_active = 1 ORDER BY created_at DESC')
        .all() as any[]);
  return rows.map((r) => mapRowToProduct(r)!).filter(Boolean);
}

export function getShopProductByIdFromSql(id: string): ShopProductRecord | null {
  initSqliteShopTables();
  const db = getSqliteDb();
  const cleanId = String(id || '').trim();
  if (!cleanId) return null;
  const row = db.prepare('SELECT * FROM shop_products WHERE id = ?').get(cleanId);
  return mapRowToProduct(row);
}

export function createShopProductInSql(input: {
  id: string;
  name: string;
  description?: string;
  category?: string;
  priceInr: number;
  mrpInr?: number;
  imageUrl?: string;
  images?: string[];
  stock?: number;
  isActive?: boolean;
  codEnabled?: boolean;
  badge?: string;
}): ShopProductRecord {
  initSqliteShopTables();
  const db = getSqliteDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const priceInr = Math.max(1, Number(Number(input.priceInr || 0).toFixed(2)));
  const priceUsd = Number((priceInr / 100).toFixed(2));
  const mrpInr = Math.max(0, Number(Number(input.mrpInr || 0).toFixed(2)));
  const stock = Math.max(0, Math.floor(Number(input.stock ?? 100)));

  const normalizedImages = Array.isArray(input.images)
    ? input.images.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8)
    : [];
  const fallbackImg = String(input.imageUrl || '').trim();
  const finalImages = normalizedImages.length > 0 ? normalizedImages : fallbackImg ? [fallbackImg] : [];
  const primaryImg = finalImages[0] || '';

  db.prepare(`
    INSERT INTO shop_products (
      id, name, description, category, price_inr, price_usd, mrp_inr,
      image_url, images_json, stock, is_active, cod_enabled, badge, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    input.id,
    String(input.name || '').trim().slice(0, 140),
    String(input.description || '').trim().slice(0, 1200),
    String(input.category || 'General').trim().slice(0, 60),
    priceInr,
    priceUsd,
    mrpInr,
    primaryImg,
    JSON.stringify(finalImages),
    stock,
    input.isActive === false ? 0 : 1,
    input.codEnabled === false ? 0 : 1,
    String(input.badge || '').trim().slice(0, 40),
    nowMs,
    nowIso
  );

  return getShopProductByIdFromSql(input.id)!;
}

export function updateShopProductInSql(
  id: string,
  patch: Partial<{
    name: string;
    description: string;
    category: string;
    priceInr: number;
    mrpInr: number;
    imageUrl: string;
    images: string[];
    stock: number;
    isActive: boolean;
    codEnabled: boolean;
    badge: string;
  }>
): ShopProductRecord | null {
  initSqliteShopTables();
  const db = getSqliteDb();
  const existing = getShopProductByIdFromSql(id);
  if (!existing) return null;

  const nextPriceInr =
    patch.priceInr !== undefined
      ? Math.max(1, Number(Number(patch.priceInr).toFixed(2)))
      : existing.priceInr;
  const nextPriceUsd = Number((nextPriceInr / 100).toFixed(2));
  const nextMrpInr =
    patch.mrpInr !== undefined
      ? Math.max(0, Number(Number(patch.mrpInr).toFixed(2)))
      : existing.mrpInr;
  const nextStock =
    patch.stock !== undefined ? Math.max(0, Math.floor(Number(patch.stock))) : existing.stock;
  const nowIso = new Date().toISOString();

  let nextImages = existing.images || (existing.imageUrl ? [existing.imageUrl] : []);
  if (patch.images !== undefined) {
    nextImages = patch.images.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8);
  } else if (patch.imageUrl !== undefined) {
    const cleanSingle = String(patch.imageUrl || '').trim();
    if (!cleanSingle) {
      nextImages = [];
    } else if (nextImages.length <= 1) {
      nextImages = [cleanSingle];
    } else {
      nextImages = [cleanSingle, ...nextImages.filter((u) => u !== cleanSingle)].slice(0, 8);
    }
  }
  const nextPrimaryImg = nextImages[0] || '';

  db.prepare(`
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
    patch.name !== undefined ? String(patch.name).trim().slice(0, 140) : existing.name,
    patch.description !== undefined
      ? String(patch.description).trim().slice(0, 1200)
      : existing.description,
    patch.category !== undefined ? String(patch.category).trim().slice(0, 60) : existing.category,
    nextPriceInr,
    nextPriceUsd,
    nextMrpInr,
    nextPrimaryImg,
    JSON.stringify(nextImages),
    nextStock,
    patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.isActive ? 1 : 0,
    patch.codEnabled !== undefined ? (patch.codEnabled ? 1 : 0) : existing.codEnabled ? 1 : 0,
    patch.badge !== undefined ? String(patch.badge).trim().slice(0, 40) : existing.badge,
    nowIso,
    existing.id
  );

  return getShopProductByIdFromSql(existing.id);
}

export function deleteShopProductFromSql(id: string): boolean {
  initSqliteShopTables();
  const db = getSqliteDb();
  const cleanId = String(id || '').trim();
  if (!cleanId) return false;
  const res = db.prepare('DELETE FROM shop_products WHERE id = ?').run(cleanId) as any;
  return Number(res?.changes || 0) > 0;
}

export function replaceAllShopProductsInSql(products: ShopProductRecord[]): void {
  initSqliteShopTables();
  const db = getSqliteDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM shop_products').run();
    const insertStmt = db.prepare(`
      INSERT INTO shop_products (
        id, name, description, category, price_inr, price_usd, mrp_inr,
        image_url, images_json, stock, is_active, cod_enabled, badge, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of products || []) {
      if (!p || !p.id) continue;
      const imgs = Array.isArray(p.images) ? p.images.filter(Boolean) : p.imageUrl ? [p.imageUrl] : [];
      const primaryImg = imgs[0] || p.imageUrl || '';
      const priceInr = Math.max(1, Number(Number(p.priceInr || 0).toFixed(2)));
      const priceUsd = Number((priceInr / 100).toFixed(2));
      insertStmt.run(
        String(p.id).trim(),
        String(p.name || '').trim().slice(0, 140),
        String(p.description || '').trim().slice(0, 1200),
        String(p.category || 'General').trim().slice(0, 60),
        priceInr,
        priceUsd,
        Math.max(0, Number(Number(p.mrpInr || 0).toFixed(2))),
        primaryImg,
        JSON.stringify(imgs),
        Math.max(0, Math.floor(Number(p.stock ?? 0))),
        p.isActive === false ? 0 : 1,
        p.codEnabled === false ? 0 : 1,
        String(p.badge || '').trim().slice(0, 40),
        Number(p.createdAt) || Date.now(),
        String(p.updatedAt || new Date().toISOString())
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

export function getShopOrderByIdFromSql(id: string): ShopOrderRecord | null {
  initSqliteShopTables();
  const db = getSqliteDb();
  const cleanId = String(id || '').trim();
  if (!cleanId) return null;
  const row = db.prepare('SELECT * FROM shop_orders WHERE id = ?').get(cleanId);
  return mapRowToOrder(row);
}

export function getShopOrderByJaduPeOrderIdFromSql(jadupeOrderId: string): ShopOrderRecord | null {
  initSqliteShopTables();
  const db = getSqliteDb();
  const cleanId = String(jadupeOrderId || '').trim();
  if (!cleanId) return null;
  const row = db
    .prepare('SELECT * FROM shop_orders WHERE jadupe_order_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(cleanId);
  return mapRowToOrder(row);
}

export function listShopOrdersForUserFromSql(userId: string, limit = 50): ShopOrderRecord[] {
  initSqliteShopTables();
  const db = getSqliteDb();
  const cleanUid = String(userId || '').trim();
  if (!cleanUid) return [];
  const safeLimit = Math.max(1, Math.min(200, Math.floor(Number(limit) || 50)));
  const rows = db
    .prepare('SELECT * FROM shop_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(cleanUid, safeLimit) as any[];
  return rows.map((r) => mapRowToOrder(r)!).filter(Boolean);
}

export function listAllShopOrdersFromSql(limit = 150): ShopOrderRecord[] {
  initSqliteShopTables();
  const db = getSqliteDb();
  const safeLimit = Math.max(1, Math.min(300, Math.floor(Number(limit) || 150)));
  const rows = db
    .prepare('SELECT * FROM shop_orders ORDER BY created_at DESC LIMIT ?')
    .all(safeLimit) as any[];
  return rows.map((r) => mapRowToOrder(r)!).filter(Boolean);
}

/**
 * Atomically places a Shop order (single product OR multi-item shopping cart):
 * - Validates every product is active, has sufficient stock, and supports COD (if COD chosen).
 * - Computes server-authoritative totalInr and totalUsd from SQLite prices.
 * - For COD: decrements stock for every item, inserts PLACED / COD_PENDING order.
 * - For NEXA_BALANCE: verifies & deducts user wallet atomically, decrements stock, inserts CONFIRMED / PAID order.
 * - For JADUPE: verifies stock, inserts PENDING_PAYMENT / PENDING order (stock decremented on payment confirm).
 */
export function placeShopOrderAtomicInSql(params: {
  orderId: string;
  userId: string;
  userPhone: string;
  userNickname: string;
  productId?: string;
  quantity?: number;
  items?: Array<{ productId: string; quantity: number }>;
  paymentMethod: ShopPaymentMethod;
  preferredWallet?: 'auto' | 'rechargeBalance' | 'withdrawalBalance';
  jadupeOrderId?: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity?: string;
  shippingPincode?: string;
}): {
  success: boolean;
  error?: string;
  order?: ShopOrderRecord;
  updatedUser?: any;
  walletSource?: string;
  deductedRechargeUsd?: number;
  deductedWithdrawalUsd?: number;
} {
  initSqliteShopTables();
  initSqliteUsersTable();
  const db = getSqliteDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Merge & deduplicate requested line items
  const rawItems: Array<{ productId: string; quantity: number }> =
    Array.isArray(params.items) && params.items.length > 0
      ? params.items
      : params.productId
      ? [{ productId: params.productId, quantity: params.quantity ?? 1 }]
      : [];

  const mergedQtyByProduct = new Map<string, number>();
  for (const item of rawItems) {
    const pid = String(item?.productId || '').trim();
    if (!pid) continue;
    const q = Math.max(1, Math.min(20, Math.floor(Number(item?.quantity) || 1)));
    mergedQtyByProduct.set(pid, Math.min(20, (mergedQtyByProduct.get(pid) || 0) + q));
  }

  if (mergedQtyByProduct.size === 0) {
    return { success: false, error: 'At least one valid product is required.' };
  }
  if (mergedQtyByProduct.size > 25) {
    return { success: false, error: 'Maximum 25 distinct products allowed per order.' };
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const resolvedItems: ShopOrderItemRecord[] = [];
    let totalInr = 0;
    let totalUnits = 0;

    for (const [pid, qty] of mergedQtyByProduct.entries()) {
      const prodRow = db
        .prepare('SELECT * FROM shop_products WHERE id = ?')
        .get(pid) as any;
      const product = mapRowToProduct(prodRow);
      if (!product || !product.isActive) {
        db.exec('ROLLBACK');
        return { success: false, error: 'One or more products are unavailable or no longer active.' };
      }
      if (product.stock < qty) {
        db.exec('ROLLBACK');
        return {
          success: false,
          error:
            product.stock <= 0
              ? `"${product.name}" is currently out of stock.`
              : `Only ${product.stock} unit(s) of "${product.name}" available in stock.`,
        };
      }
      if (params.paymentMethod === 'COD' && !product.codEnabled) {
        db.exec('ROLLBACK');
        return {
          success: false,
          error: `Cash on Delivery (COD) is not enabled for "${product.name}".`,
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
        lineTotalInr,
      });
    }

    const totalUsd = Number((totalInr / 100).toFixed(2));
    const primaryItem = resolvedItems[0];
    const summaryProductName =
      resolvedItems.length === 1
        ? primaryItem.productName
        : `${primaryItem.productName} + ${resolvedItems.length - 1} more`;

    let walletSource = '';
    let deductedRechargeUsd = 0;
    let deductedWithdrawalUsd = 0;
    let paymentStatus: ShopPaymentStatus = 'PENDING';
    let orderStatus: ShopOrderStatus = 'PENDING_PAYMENT';

    if (params.paymentMethod === 'NEXA_BALANCE') {
      const rawUid = String(params.userId || '').trim();
      const cleanPhone = rawUid.replace(/\D/g, '').slice(-10);
      const userRow = db
        .prepare(
          'SELECT * FROM platform_users WHERE id = ? OR (phone = ? AND length(?) = 10) LIMIT 1'
        )
        .get(rawUid, cleanPhone, cleanPhone) as any;

      if (!userRow) {
        db.exec('ROLLBACK');
        return { success: false, error: 'User account not found.' };
      }

      const curRecharge = Math.max(0, Number(userRow.recharge_balance || 0));
      const curWithdrawal = Math.max(0, Number(userRow.withdrawal_balance || 0));
      const pref = params.preferredWallet || 'auto';

      if (pref === 'rechargeBalance') {
        if (curRecharge + 0.0001 < totalUsd) {
          db.exec('ROLLBACK');
          return {
            success: false,
            error: `Insufficient Charged Balance ($${curRecharge.toFixed(2)} available, $${totalUsd.toFixed(2)} required).`,
          };
        }
        deductedRechargeUsd = totalUsd;
        walletSource = 'rechargeBalance';
      } else if (pref === 'withdrawalBalance') {
        if (curWithdrawal + 0.0001 < totalUsd) {
          db.exec('ROLLBACK');
          return {
            success: false,
            error: `Insufficient Withdrawal Balance ($${curWithdrawal.toFixed(2)} available, $${totalUsd.toFixed(2)} required).`,
          };
        }
        deductedWithdrawalUsd = totalUsd;
        walletSource = 'withdrawalBalance';
      } else {
        const combined = Number((curRecharge + curWithdrawal).toFixed(2));
        if (combined + 0.0001 < totalUsd) {
          db.exec('ROLLBACK');
          return {
            success: false,
            error: `Insufficient Nexa AI Balance ($${combined.toFixed(2)} available, $${totalUsd.toFixed(2)} required).`,
          };
        }
        deductedRechargeUsd = Number(Math.min(curRecharge, totalUsd).toFixed(2));
        deductedWithdrawalUsd = Number(Math.max(0, totalUsd - deductedRechargeUsd).toFixed(2));
        walletSource =
          deductedRechargeUsd > 0 && deductedWithdrawalUsd > 0
            ? 'mixed'
            : deductedRechargeUsd > 0
            ? 'rechargeBalance'
            : 'withdrawalBalance';
      }

      const nextRecharge = Math.max(0, Number((curRecharge - deductedRechargeUsd).toFixed(2)));
      const nextWithdrawal = Math.max(0, Number((curWithdrawal - deductedWithdrawalUsd).toFixed(2)));

      db.prepare(`
        UPDATE platform_users
        SET recharge_balance = ?,
            withdrawal_balance = ?,
            balance_updated_at = ?,
            updated_at = ?
        WHERE id = ?
      `).run(nextRecharge, nextWithdrawal, nowIso, nowIso, userRow.id);

      try {
        const parsed = JSON.parse(userRow.raw_json || '{}');
        parsed.rechargeBalance = nextRecharge;
        parsed.withdrawalBalance = nextWithdrawal;
        const zeroSet = new Set<string>(
          Array.isArray(parsed.explicitZeroWallets) ? parsed.explicitZeroWallets : []
        );
        if (nextRecharge === 0) zeroSet.add('rechargeBalance');
        else zeroSet.delete('rechargeBalance');
        if (nextWithdrawal === 0) zeroSet.add('withdrawalBalance');
        else zeroSet.delete('withdrawalBalance');
        parsed.explicitZeroWallets = Array.from(zeroSet);
        parsed.isExplicitZeroReset = false;
        parsed.balanceUpdatedAt = nowIso;
        parsed.updatedAt = nowIso;
        db.prepare('UPDATE platform_users SET raw_json = ? WHERE id = ?').run(
          JSON.stringify(parsed),
          userRow.id
        );
      } catch {}

      paymentStatus = 'PAID';
      orderStatus = 'CONFIRMED';
    } else if (params.paymentMethod === 'COD') {
      paymentStatus = 'COD_PENDING';
      orderStatus = 'PLACED';
    } else {
      paymentStatus = 'PENDING';
      orderStatus = 'PENDING_PAYMENT';
    }

    if (params.paymentMethod === 'COD' || params.paymentMethod === 'NEXA_BALANCE') {
      const decStmt = db.prepare(
        'UPDATE shop_products SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock >= ?'
      );
      for (const item of resolvedItems) {
        const dec = decStmt.run(item.quantity, nowIso, item.productId, item.quantity) as any;
        if (Number(dec?.changes || 0) === 0) {
          db.exec('ROLLBACK');
          return { success: false, error: `Insufficient stock for "${item.productName}".` };
        }
      }
    }

    db.prepare(`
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
      String(params.userId || '').trim(),
      String(params.userPhone || '').trim(),
      String(params.userNickname || '').trim(),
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
      String(params.jadupeOrderId || '').trim(),
      walletSource,
      String(params.shippingName || '').trim().slice(0, 120),
      String(params.shippingPhone || '').trim().slice(0, 20),
      String(params.shippingAddress || '').trim().slice(0, 400),
      String(params.shippingCity || '').trim().slice(0, 80),
      String(params.shippingPincode || '').trim().slice(0, 16),
      nowMs,
      nowIso
    );

    const createdRow = db.prepare('SELECT * FROM shop_orders WHERE id = ?').get(params.orderId);
    db.exec('COMMIT');

    const updatedUser =
      params.paymentMethod === 'NEXA_BALANCE'
        ? getUserByIdOrPhoneFromSql(params.userId)
        : undefined;

    return {
      success: true,
      order: mapRowToOrder(createdRow)!,
      updatedUser,
      walletSource,
      deductedRechargeUsd,
      deductedWithdrawalUsd,
    };
  } catch (err: any) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return { success: false, error: err?.message || 'Failed to place shop order.' };
  }
}

export function attachJaduPeIdToShopOrderInSql(
  shopOrderId: string,
  jadupeOrderId: string
): ShopOrderRecord | null {
  initSqliteShopTables();
  const db = getSqliteDb();
  const nowIso = new Date().toISOString();
  db.prepare('UPDATE shop_orders SET jadupe_order_id = ?, updated_at = ? WHERE id = ?').run(
    String(jadupeOrderId || '').trim(),
    nowIso,
    String(shopOrderId || '').trim()
  );
  return getShopOrderByIdFromSql(shopOrderId);
}

/**
 * Atomically marks a JaduPe Shop order as PAID & CONFIRMED and decrements product stock once for all items.
 */
export function markShopOrderPaidByJaduPeAtomicInSql(
  jadupeOrderId: string,
  details?: { utrNumber?: string }
): { newlyPaid: boolean; order: ShopOrderRecord | null } {
  initSqliteShopTables();
  const db = getSqliteDb();
  const cleanJpId = String(jadupeOrderId || '').trim();
  if (!cleanJpId) return { newlyPaid: false, order: null };
  const nowIso = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db
      .prepare('SELECT * FROM shop_orders WHERE jadupe_order_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(cleanJpId) as any;
    if (!row) {
      db.exec('ROLLBACK');
      return { newlyPaid: false, order: null };
    }
    const existing = mapRowToOrder(row)!;
    if (existing.paymentStatus === 'PAID') {
      db.exec('COMMIT');
      return { newlyPaid: false, order: existing };
    }

    db.prepare(`
      UPDATE shop_orders SET
        payment_status = 'PAID',
        order_status = CASE WHEN order_status = 'PENDING_PAYMENT' THEN 'CONFIRMED' ELSE order_status END,
        utr_number = COALESCE(NULLIF(?, ''), utr_number),
        updated_at = ?
      WHERE id = ?
    `).run(String(details?.utrNumber || '').trim(), nowIso, existing.id);

    const decStmt = db.prepare(
      'UPDATE shop_products SET stock = MAX(0, stock - ?), updated_at = ? WHERE id = ?'
    );
    const lineItems =
      existing.items && existing.items.length > 0
        ? existing.items
        : [{ productId: existing.productId, quantity: existing.quantity }];
    for (const item of lineItems) {
      decStmt.run(item.quantity, nowIso, item.productId);
    }

    const updated = db.prepare('SELECT * FROM shop_orders WHERE id = ?').get(existing.id);
    db.exec('COMMIT');
    return { newlyPaid: true, order: mapRowToOrder(updated) };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    throw err;
  }
}

export function updateShopOrderStatusInSql(
  orderId: string,
  patch: {
    orderStatus?: ShopOrderStatus;
    paymentStatus?: ShopPaymentStatus;
    adminNote?: string;
  }
): ShopOrderRecord | null {
  initSqliteShopTables();
  const db = getSqliteDb();
  const existing = getShopOrderByIdFromSql(orderId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE shop_orders SET
      order_status = ?,
      payment_status = ?,
      admin_note = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    patch.orderStatus || existing.orderStatus,
    patch.paymentStatus || existing.paymentStatus,
    patch.adminNote !== undefined ? String(patch.adminNote).trim().slice(0, 300) : existing.adminNote,
    nowIso,
    existing.id
  );
  return getShopOrderByIdFromSql(existing.id);
}
