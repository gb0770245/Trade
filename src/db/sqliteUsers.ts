import { getSqliteDb } from './sqliteOrders.ts';

// Initialize platform_users table in SQLite
export function initSqliteUsersTable(): void {
  const db = getSqliteDb();
  db.exec(`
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
    db.exec(`ALTER TABLE platform_users ADD COLUMN balance_updated_at TEXT;`);
  } catch {}
}

export interface SqlUserRecord {
  id: string;
  phone: string;
  password: string;
  nickname: string;
  avatar: string;
  invitationCode: string;
  invitedBy?: string | null;
  inviterName?: string | null;
  inviterId?: string | null;
  rechargeBalance: number;
  withdrawalBalance: number;
  productRevenue: number;
  vipLevel: number;
  totalInvested: number;
  checkInStreak: number;
  lastCheckInDate?: string | null;
  spinChances: number;
  status: string;
  role: string;
  totalReferrals: number;
  totalCommissionEarned: number;
  bankDetails?: {
    accountHolder: string;
    bankName: string;
    accountNumber: string;
    ifscCode: string;
    upiId?: string;
  } | null;
  isDeleted?: boolean;
  isExplicitZeroReset?: boolean;
  explicitZeroWallets?: string[];
  redeemedCodes?: string[];
  balanceUpdatedAt?: string;
  bankDetailsClearedAt?: string;
  bankDetailsUpdatedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

function parseBankDetails(r: any): any {
  if (r.bank_details_json) {
    try {
      const parsed = JSON.parse(r.bank_details_json);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {}
  }
  if (r.bank_account_number || r.bank_account_holder || r.bank_ifsc_code || r.bank_upi_id) {
    return {
      accountHolder: r.bank_account_holder || '',
      bankName: r.bank_name || 'Bank IMPS',
      accountNumber: r.bank_account_number || '',
      ifscCode: r.bank_ifsc_code || '',
      upiId: r.bank_upi_id || '',
    };
  }
  return null;
}

export function mapSqlRowToUser(r: any): SqlUserRecord {
  const bankDetails = parseBankDetails(r);
  let invitedBy = r.invited_by || null;
  let inviterName = r.inviter_name || null;
  let inviterId = r.inviter_id || null;

  // Cleanse old Ravi Sahu dummy reference (R34VZ / 852539) to real Ravi Sahu (J9Y79 / 325697)
  if (
    invitedBy === 'R34VZ' ||
    inviterId === '852539' ||
    (inviterName && String(inviterName).trim().toLowerCase() === 'ravisahu')
  ) {
    invitedBy = 'J9Y79';
    inviterName = 'Ravi Sahu';
    inviterId = '325697';
  }

  // Cleanse old Anshusahu reference (EYAYY) to real Anshusahu (AAWFK / 406332)
  if (
    invitedBy === 'EYAYY' ||
    (inviterName && String(inviterName).trim().toLowerCase().includes('anshu') && (inviterId === '406332' || !inviterId))
  ) {
    invitedBy = 'AAWFK';
    inviterName = 'Anshusahu';
    inviterId = '406332';
  }

  let parsedRaw: any = {};
  if (r.raw_json) {
    try {
      parsedRaw = JSON.parse(r.raw_json) || {};
    } catch {}
  }

  const rechargeBalance = Number(r.recharge_balance) || 0;
  const withdrawalBalance = Number(r.withdrawal_balance) || 0;
  const productRevenue = Number(r.product_revenue) || 0;
  const totalInvested = Number(r.total_invested) || 0;
  const totalCommissionEarned = Number(r.total_commission_earned) || 0;
  const valByWallet: Record<string, number> = {
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    totalInvested,
    totalCommissionEarned,
  };
  const explicitZeroWallets: string[] = Array.isArray(parsedRaw?.explicitZeroWallets)
    ? parsedRaw.explicitZeroWallets.filter((w: any) => typeof w === 'string' && (valByWallet[w] ?? 0) === 0)
    : [];
  const hasAnyPositiveWallet =
    rechargeBalance > 0 ||
    withdrawalBalance > 0 ||
    productRevenue > 0 ||
    totalInvested > 0 ||
    totalCommissionEarned > 0;
  const isExplicitZeroReset = Boolean(parsedRaw?.isExplicitZeroReset) && !hasAnyPositiveWallet;
  const balanceUpdatedAt: string | undefined =
    r.balance_updated_at ||
    parsedRaw?.balanceUpdatedAt ||
    (hasAnyPositiveWallet || isExplicitZeroReset || explicitZeroWallets.length > 0
      ? r.updated_at || r.created_at || undefined
      : undefined);

  return {
    id: String(r.id),
    phone: String(r.phone),
    password: String(r.password || 'password123'),
    nickname: r.nickname || `Member_${String(r.id).slice(-4)}`,
    avatar: r.avatar || 'HD',
    invitationCode: r.invitation_code || '4AB86',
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
    status: r.status || 'active',
    role: r.role || 'user',
    totalReferrals: Number(r.total_referrals) || 0,
    totalCommissionEarned,
    bankDetails,
    isDeleted: Boolean(r.is_deleted === 1),
    isExplicitZeroReset,
    explicitZeroWallets,
    redeemedCodes: Array.isArray(parsedRaw?.redeemedCodes)
      ? parsedRaw.redeemedCodes.map((c: any) => String(c || '').trim().toUpperCase()).filter(Boolean)
      : [],
    balanceUpdatedAt,
    ...(parsedRaw?.bankDetailsClearedAt ? { bankDetailsClearedAt: String(parsedRaw.bankDetailsClearedAt) } : {}),
    ...(parsedRaw?.bankDetailsUpdatedAt ? { bankDetailsUpdatedAt: String(parsedRaw.bankDetailsUpdatedAt) } : {}),
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || new Date().toISOString(),
  };
}

export function upsertUserInSql(user: any): SqlUserRecord {
  const db = getSqliteDb();
  initSqliteUsersTable();

  const cleanPhone = String(user.phone || '').replace(/\D/g, '').slice(-10);
  const cleanId = String(user.id || user.uid || (cleanPhone ? `usr-${cleanPhone}` : `usr-${Date.now()}`)).trim();

  // Find existing row by ID or Phone to avoid dropping any existing field
  const existingRow = db.prepare(`
    SELECT * FROM platform_users 
    WHERE id = ? OR phone = ?
    LIMIT 1
  `).get(cleanId, cleanPhone) as any;

  // Resolve password: NEVER drop existing password
  let finalPassword = 'password123';
  if (user.password && String(user.password).trim().length > 0) {
    finalPassword = String(user.password).trim();
  } else if (existingRow?.password && String(existingRow.password).trim().length > 0) {
    finalPassword = String(existingRow.password).trim();
  }

  // Resolve Nickname
  const finalNickname = user.nickname?.trim() || existingRow?.nickname || (cleanPhone ? `Member_${cleanPhone.slice(-4)}` : 'Member');
  const finalAvatar = user.avatar || existingRow?.avatar || 'HD';
  const finalInviteCode = (user.invitationCode || existingRow?.invitation_code || '4AB86').trim().toUpperCase();

  // Resolve Referrer: allow updating if provided, fallback to existing only if undefined
  let finalInvitedBy = user.invitedBy !== undefined 
    ? (user.invitedBy ? String(user.invitedBy).trim().toUpperCase() : null) 
    : (existingRow?.invited_by || null);
  let finalInviterName = user.inviterName !== undefined 
    ? (user.inviterName ? String(user.inviterName).trim() : null) 
    : (existingRow?.inviter_name || null);
  let finalInviterId = user.inviterId !== undefined 
    ? (user.inviterId ? String(user.inviterId).trim() : null) 
    : (existingRow?.inviter_id || null);

  // Cleanse old Ravi Sahu dummy reference (R34VZ / 852539) to real Ravi Sahu (J9Y79 / 325697)
  if (
    finalInvitedBy === 'R34VZ' ||
    finalInviterId === '852539' ||
    (finalInviterName && finalInviterName.trim().toLowerCase() === 'ravisahu')
  ) {
    finalInvitedBy = 'J9Y79';
    finalInviterName = 'Ravi Sahu';
    finalInviterId = '325697';
  }

  // Cleanse old Anshusahu reference (EYAYY) to real Anshusahu (AAWFK / 406332)
  if (
    finalInvitedBy === 'EYAYY' ||
    (finalInviterName && String(finalInviterName).trim().toLowerCase().includes('anshu') && (finalInviterId === '406332' || !finalInviterId))
  ) {
    finalInvitedBy = 'AAWFK';
    finalInviterName = 'Anshusahu';
    finalInviterId = '406332';
  }

  let existingRaw: any = {};
  if (existingRow?.raw_json) {
    try {
      existingRaw = JSON.parse(existingRow.raw_json) || {};
    } catch {}
  }

  const parseTsSafe = (val: any): number => {
    if (!val) return 0;
    let s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) s = s.replace(' ', 'T') + 'Z';
    const ms = Date.parse(s);
    return Number.isNaN(ms) ? 0 : ms;
  };

  const existingZeros: string[] = Array.isArray(existingRaw?.explicitZeroWallets)
    ? existingRaw.explicitZeroWallets
    : [];
  const incomingZeros: string[] = Array.isArray(user.explicitZeroWallets)
    ? user.explicitZeroWallets
    : [];
  const zeroWalletSet = new Set<string>([...existingZeros, ...incomingZeros]);

  const incomingHasExplicitReset = Boolean(user.isExplicitZeroReset);
  const existingPositive =
    existingRow &&
    ((Number(existingRow.recharge_balance) || 0) > 0 ||
      (Number(existingRow.withdrawal_balance) || 0) > 0 ||
      (Number(existingRow.product_revenue) || 0) > 0 ||
      (Number(existingRow.total_invested) || 0) > 0 ||
      (Number(existingRow.total_commission_earned) || 0) > 0);
  const existingBalTs = existingRow
    ? parseTsSafe(existingRow.balance_updated_at || existingRaw?.balanceUpdatedAt) ||
      (existingPositive ? parseTsSafe(existingRow.updated_at || existingRow.created_at) : 0)
    : 0;
  const incomingBalTs = parseTsSafe(user.balanceUpdatedAt);
  const blockZeroOverwrite = (field: string, existingVal: number, incomingVal: number): boolean => {
    if (existingVal <= 0 || incomingVal !== 0) return false;
    if (incomingHasExplicitReset || incomingZeros.includes(field)) return false;
    if (incomingBalTs > 0 && (existingBalTs === 0 || incomingBalTs >= existingBalTs - 1000)) return false;
    return true;
  };

  // Resolve Balances safely: accept any valid numeric balance (including 0 when explicitly deducted or reset)
  const rawRecharge =
    user.rechargeBalance !== undefined && user.rechargeBalance !== null && !isNaN(Number(user.rechargeBalance))
      ? Math.max(0, Number(user.rechargeBalance))
      : Number(existingRow?.recharge_balance || 0);
  const rechargeBalance = blockZeroOverwrite('rechargeBalance', Number(existingRow?.recharge_balance || 0), rawRecharge)
    ? Number(existingRow?.recharge_balance || 0)
    : rawRecharge;

  const rawWithdrawal =
    user.withdrawalBalance !== undefined && user.withdrawalBalance !== null && !isNaN(Number(user.withdrawalBalance))
      ? Math.max(0, Number(user.withdrawalBalance))
      : Number(existingRow?.withdrawal_balance || 0);
  const withdrawalBalance = blockZeroOverwrite('withdrawalBalance', Number(existingRow?.withdrawal_balance || 0), rawWithdrawal)
    ? Number(existingRow?.withdrawal_balance || 0)
    : rawWithdrawal;

  const rawProductRevenue =
    user.productRevenue !== undefined && user.productRevenue !== null && !isNaN(Number(user.productRevenue))
      ? Number(user.productRevenue)
      : Number(existingRow?.product_revenue || 0);
  const productRevenue = blockZeroOverwrite('productRevenue', Number(existingRow?.product_revenue || 0), rawProductRevenue)
    ? Number(existingRow?.product_revenue || 0)
    : rawProductRevenue;

  const vipLevel = user.vipLevel !== undefined && user.vipLevel !== null && !isNaN(Number(user.vipLevel))
    ? Number(user.vipLevel)
    : Number(existingRow?.vip_level || 0);

  const rawTotalInvested =
    user.totalInvested !== undefined && user.totalInvested !== null && !isNaN(Number(user.totalInvested))
      ? Number(user.totalInvested)
      : Number(existingRow?.total_invested || 0);
  const totalInvested = blockZeroOverwrite('totalInvested', Number(existingRow?.total_invested || 0), rawTotalInvested)
    ? Number(existingRow?.total_invested || 0)
    : rawTotalInvested;

  const checkInStreak = user.checkInStreak !== undefined && user.checkInStreak !== null && !isNaN(Number(user.checkInStreak))
    ? Number(user.checkInStreak)
    : Number(existingRow?.check_in_streak || 0);

  const lastCheckInDate = user.lastCheckInDate || existingRow?.last_check_in_date || null;

  const spinChances = user.spinChances !== undefined && user.spinChances !== null && !isNaN(Number(user.spinChances))
    ? Number(user.spinChances)
    : Number(existingRow?.spin_chances || 0);

  const status = user.status || existingRow?.status || 'active';
  const role = user.role || existingRow?.role || 'user';

  const totalReferrals = Math.max(
    Number(user.totalReferrals) || 0,
    Number(existingRow?.total_referrals) || 0
  );

  const allowCommissionZero =
    Boolean(user.isExplicitZeroReset) || incomingZeros.includes('totalCommissionEarned');
  const totalCommissionEarned = allowCommissionZero
    ? Math.max(0, Number(user.totalCommissionEarned) || 0)
    : Math.max(
        Number(user.totalCommissionEarned) || 0,
        Number(existingRow?.total_commission_earned) || 0
      );

  // Maintain clean per-wallet explicit zero markers (clear marker whenever wallet > 0)
  const finalWalletVals: Record<string, number> = {
    rechargeBalance,
    withdrawalBalance,
    productRevenue,
    totalInvested,
    totalCommissionEarned,
  };
  for (const [wName, wVal] of Object.entries(finalWalletVals)) {
    if (wVal > 0) {
      zeroWalletSet.delete(wName);
    } else if (incomingHasExplicitReset) {
      zeroWalletSet.add(wName);
    }
  }
  const finalExplicitZeroWallets = Array.from(zeroWalletSet);
  const anyPositiveFinal =
    rechargeBalance > 0 ||
    withdrawalBalance > 0 ||
    productRevenue > 0 ||
    totalInvested > 0 ||
    totalCommissionEarned > 0;
  const finalIsExplicitZeroReset = Boolean(user.isExplicitZeroReset) && !anyPositiveFinal;

  // Resolve Bank Details: preserve existing valid bank details unless explicitly cleared by user,
  // and prevent stale cached copies from resurrecting a deleted bank account.
  const nowIso = new Date().toISOString();
  const existingBank = existingRow ? parseBankDetails(existingRow) : null;
  const incomingBank = user.bankDetails && typeof user.bankDetails === 'object' ? user.bankDetails : null;
  const hasIncomingBank = Boolean(
    incomingBank &&
      (String(incomingBank.accountNumber || '').trim() || String(incomingBank.upiId || '').trim())
  );
  const existingClearedTs = parseTsSafe(existingRaw?.bankDetailsClearedAt);
  const existingBankUpdatedTs = parseTsSafe(existingRaw?.bankDetailsUpdatedAt);
  const incomingClearedTs = parseTsSafe(user.bankDetailsClearedAt);
  const incomingBankUpdatedTs = parseTsSafe(user.bankDetailsUpdatedAt);
  const incomingRecordTs = parseTsSafe(user.updatedAt);

  const explicitClearBank =
    !hasIncomingBank &&
    (Boolean(user.clearBankDetails) ||
      (incomingClearedTs > 0 && incomingClearedTs >= existingBankUpdatedTs));

  let finalBank: any = explicitClearBank ? null : existingBank;
  let finalBankClearedAt: string | undefined = explicitClearBank
    ? String(user.bankDetailsClearedAt || nowIso)
    : existingRaw?.bankDetailsClearedAt || undefined;
  let finalBankUpdatedAt: string | undefined = explicitClearBank
    ? undefined
    : existingRaw?.bankDetailsUpdatedAt || undefined;

  if (hasIncomingBank && incomingBank) {
    const isStaleResurrection =
      existingClearedTs > 0 &&
      !incomingBankUpdatedTs &&
      incomingRecordTs > 0 &&
      incomingRecordTs <= existingClearedTs;
    const isOlderThanClear =
      existingClearedTs > 0 &&
      incomingBankUpdatedTs > 0 &&
      incomingBankUpdatedTs <= existingClearedTs;

    if (isStaleResurrection || isOlderThanClear) {
      finalBank = null;
      finalBankClearedAt = existingRaw?.bankDetailsClearedAt;
      finalBankUpdatedAt = undefined;
    } else {
      finalBank = {
        accountHolder: incomingBank.accountHolder?.trim() || existingBank?.accountHolder || '',
        bankName: incomingBank.bankName?.trim() || existingBank?.bankName || 'Bank IMPS',
        accountNumber: incomingBank.accountNumber?.trim() || existingBank?.accountNumber || '',
        ifscCode: (incomingBank.ifscCode?.trim() || existingBank?.ifscCode || '').toUpperCase(),
        upiId: incomingBank.upiId?.trim() || existingBank?.upiId || '',
      };
      finalBankUpdatedAt = String(user.bankDetailsUpdatedAt || nowIso);
      finalBankClearedAt = undefined;
    }
  } else if (existingClearedTs > 0 && !existingBank) {
    finalBank = null;
    finalBankClearedAt = existingRaw?.bankDetailsClearedAt;
    finalBankUpdatedAt = undefined;
  }

  const bankHolder = finalBank?.accountHolder || null;
  const bankNumber = finalBank?.accountNumber || null;
  const bankIfsc = finalBank?.ifscCode || null;
  const bankName = finalBank?.bankName || null;
  const bankUpi = finalBank?.upiId || null;
  const bankDetailsJson = finalBank ? JSON.stringify(finalBank) : null;
  const parseJoinTs = (val?: string | null): number => {
    if (!val) return 0;
    const ms = Date.parse(String(val));
    return Number.isNaN(ms) ? 0 : ms;
  };
  const existingCreatedTs = parseJoinTs(existingRow?.created_at);
  const incomingCreatedTs = parseJoinTs(user.createdAt);
  const createdAt =
    existingCreatedTs > 0 && incomingCreatedTs > 0
      ? (existingCreatedTs <= incomingCreatedTs ? existingRow.created_at : user.createdAt)
      : (existingRow?.created_at || user.createdAt || nowIso);
  const updatedAt = user.updatedAt || nowIso;

  const financialChanged = !existingRow
    ? anyPositiveFinal || finalIsExplicitZeroReset || finalExplicitZeroWallets.length > 0
    : Math.abs(rechargeBalance - (Number(existingRow.recharge_balance) || 0)) > 0.0001 ||
      Math.abs(withdrawalBalance - (Number(existingRow.withdrawal_balance) || 0)) > 0.0001 ||
      Math.abs(productRevenue - (Number(existingRow.product_revenue) || 0)) > 0.0001 ||
      Math.abs(totalInvested - (Number(existingRow.total_invested) || 0)) > 0.0001 ||
      Math.abs(totalCommissionEarned - (Number(existingRow.total_commission_earned) || 0)) > 0.0001;

  let balanceUpdatedAt: string | null =
    existingRow?.balance_updated_at || existingRaw?.balanceUpdatedAt || null;
  if (incomingBalTs > existingBalTs && user.balanceUpdatedAt) {
    balanceUpdatedAt = String(user.balanceUpdatedAt);
  } else if (financialChanged) {
    balanceUpdatedAt = user.balanceUpdatedAt || nowIso;
  }

  const mergedRedeemedCodes: string[] = Array.from(
    new Set([
      ...(Array.isArray(existingRaw?.redeemedCodes) ? existingRaw.redeemedCodes : []),
      ...(Array.isArray(user.redeemedCodes) ? user.redeemedCodes : []),
    ].map((c: any) => String(c || '').trim().toUpperCase()).filter(Boolean))
  );

  const nextRawObj: any = {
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
    ...(balanceUpdatedAt ? { balanceUpdatedAt } : {}),
    updatedAt,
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

  const stmt = db.prepare(`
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
    cleanId, cleanPhone, finalPassword, finalNickname, finalAvatar, finalInviteCode,
    finalInvitedBy, finalInviterName, finalInviterId, rechargeBalance,
    withdrawalBalance, productRevenue, vipLevel, totalInvested,
    checkInStreak, lastCheckInDate, spinChances, status,
    role, totalReferrals, totalCommissionEarned,
    bankHolder, bankNumber, bankIfsc,
    bankName, bankUpi, bankDetailsJson, rawJson,
    balanceUpdatedAt, createdAt, updatedAt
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
    balanceUpdatedAt: balanceUpdatedAt || undefined,
    ...(finalBankClearedAt ? { bankDetailsClearedAt: finalBankClearedAt } : {}),
    ...(finalBankUpdatedAt ? { bankDetailsUpdatedAt: finalBankUpdatedAt } : {}),
    createdAt,
    updatedAt,
  };
}

export function clearUserBankDetailsInSql(
  userId: string,
  phone: string,
  clearedAtIso: string
): void {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const cleanId = String(userId || '').trim();
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  const rows = db
    .prepare(
      `SELECT id, raw_json FROM platform_users WHERE id = ? OR (phone = ? AND ? != '')`
    )
    .all(cleanId, cleanPhone, cleanPhone) as Array<{ id: string; raw_json?: string }>;

  const updateStmt = db.prepare(`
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
    let raw: any = {};
    if (row.raw_json) {
      try {
        raw = JSON.parse(row.raw_json) || {};
      } catch {}
    }
    raw.bankDetails = null;
    raw.bankDetailsClearedAt = clearedAtIso;
    delete raw.bankDetailsUpdatedAt;
    delete raw.clearBankDetails;
    raw.updatedAt = clearedAtIso;
    updateStmt.run(JSON.stringify(raw), clearedAtIso, row.id);
  }
}

export function getUserByIdOrPhoneFromSql(identifier: string): SqlUserRecord | null {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(identifier || '').trim();
  if (!raw) return null;

  const digits = raw.replace(/\D/g, '');
  const cleanPhone = digits.length >= 10 ? digits.slice(-10) : '';
  const upperCode = raw.toUpperCase();

  let row: any = db.prepare(`
    SELECT * FROM platform_users
    WHERE is_deleted = 0 AND id = ?
    LIMIT 1
  `).get(raw);

  if (!row && cleanPhone.length === 10) {
    row = db.prepare(`
      SELECT * FROM platform_users
      WHERE is_deleted = 0
        AND (phone = ? OR substr(replace(replace(replace(phone, '+', ''), ' ', ''), '-', ''), -10) = ?)
      LIMIT 1
    `).get(cleanPhone, cleanPhone);
  }

  if (!row && upperCode.length >= 3) {
    row = db.prepare(`
      SELECT * FROM platform_users
      WHERE is_deleted = 0 AND UPPER(invitation_code) = ?
      LIMIT 1
    `).get(upperCode);
  }

  if (!row) return null;
  return mapSqlRowToUser(row);
}

export function getAllUsersFromSql(includeDeleted: boolean = false): SqlUserRecord[] {
  const db = getSqliteDb();
  initSqliteUsersTable();

  // Load deleted users blacklist
  const deletedSet = new Set<string>();
  try {
    const fs = require('fs');
    const path = require('path');
    const delPath = path.resolve(process.cwd(), 'src/data/deleted_users.json');
    if (fs.existsSync(delPath)) {
      const parsed = JSON.parse(fs.readFileSync(delPath, 'utf-8'));
      if (Array.isArray(parsed)) {
        parsed.forEach((x: any) => {
          if (typeof x === 'string') deletedSet.add(x.trim());
          else if (x?.id) deletedSet.add(String(x.id).trim());
          else if (x?.phone) deletedSet.add(String(x.phone).replace(/\D/g, '').slice(-10));
        });
      }
    }
  } catch {}

  const query = includeDeleted
    ? `SELECT rowid as _rowid, * FROM platform_users ORDER BY datetime(created_at) DESC, rowid DESC`
    : `SELECT rowid as _rowid, * FROM platform_users WHERE is_deleted = 0 ORDER BY datetime(created_at) DESC, rowid DESC`;

  const rows = db.prepare(query).all() as any[];
  const rowIdByUserId = new Map<string, number>();
  rows.forEach((r) => {
    if (r?.id) rowIdByUserId.set(String(r.id), Number(r._rowid) || 0);
  });
  const mapped = rows.map(mapSqlRowToUser).filter((u) => {
    const uId = String(u.id || '').trim();
    const uPhone = String(u.phone || '').replace(/\D/g, '').slice(-10);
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

export function hardDeleteUserInSql(userId: string, phone?: string): boolean {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const cleanId = String(userId || '').trim();
  const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';

  let changes = 0;
  if (cleanPhone) {
    const res = db.prepare(`
      DELETE FROM platform_users 
      WHERE id = ? 
         OR phone = ? 
         OR phone LIKE ?
    `).run(cleanId, cleanPhone, `%${cleanPhone}%`);
    changes = Number(res.changes);
  } else {
    const res = db.prepare(`
      DELETE FROM platform_users 
      WHERE id = ? 
    `).run(cleanId);
    changes = Number(res.changes);
  }

  return changes > 0;
}

export function softDeleteUserInSql(userId: string, phone?: string): boolean {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const cleanId = String(userId).trim();
  const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';

  // Soft delete: keep the record, balances, bank details, and history intact!
  const res = db.prepare(`
    UPDATE platform_users 
    SET is_deleted = 1, status = 'suspended', updated_at = datetime('now')
    WHERE id = ? OR phone = ?
  `).run(cleanId, cleanPhone);

  return res.changes > 0;
}

export function initAndSyncSqlUsers(initialUsers: any[]): void {
  const db = getSqliteDb();
  initSqliteUsersTable();

  // Read deleted users blacklist so deleted accounts NEVER restore
  const deletedSet = new Set<string>();
  try {
    const fs = require('fs');
    const path = require('path');
    const delPath = path.resolve(process.cwd(), 'src/data/deleted_users.json');
    if (fs.existsSync(delPath)) {
      const parsed = JSON.parse(fs.readFileSync(delPath, 'utf-8'));
      if (Array.isArray(parsed)) {
        parsed.forEach((x: any) => {
          if (typeof x === 'string') deletedSet.add(x.trim());
          else if (x?.id) deletedSet.add(String(x.id).trim());
          else if (x?.phone) deletedSet.add(String(x.phone).replace(/\D/g, '').slice(-10));
        });
      } else if (parsed && typeof parsed === 'object') {
        (parsed.deletedIds || []).forEach((id: string) => deletedSet.add(String(id).trim()));
        (parsed.deletedPhones || []).forEach((p: string) => deletedSet.add(String(p).replace(/\D/g, '').slice(-10)));
      }
    }
  } catch {}

  console.log(`[SQLite Users] Initializing users table and checking ${initialUsers.length} records...`);
  let syncedCount = 0;
  for (const u of initialUsers) {
    if (u && (u.id || u.phone)) {
      const uId = String(u.id || '').trim();
      const uPhone = String(u.phone || '').replace(/\D/g, '').slice(-10);
      if (deletedSet.has(uId) || (uPhone && deletedSet.has(uPhone))) {
        // Blacklisted permanently: remove if present in DB
        hardDeleteUserInSql(uId, uPhone);
        continue;
      }

      // Check existing SQLite row: NEVER overwrite a newer SQLite balance with an older or $0 disk backup record
      const existingRow = db.prepare(`
        SELECT id, updated_at, balance_updated_at, recharge_balance, withdrawal_balance, product_revenue, total_invested, total_commission_earned, raw_json FROM platform_users
        WHERE id = ? OR (phone = ? AND length(?) = 10)
        LIMIT 1
      `).get(uId, uPhone, uPhone) as any;

      if (existingRow) {
        const parseDate = (v: any) => {
          if (!v) return 0;
          const ms = Date.parse(String(v).replace(' ', 'T'));
          return Number.isNaN(ms) ? 0 : ms;
        };
        let parsedExistingRaw: any = {};
        if (existingRow.raw_json) {
          try { parsedExistingRaw = JSON.parse(existingRow.raw_json) || {}; } catch {}
        }
        const existingPos =
          (Number(existingRow.recharge_balance) || 0) > 0 ||
          (Number(existingRow.withdrawal_balance) || 0) > 0 ||
          (Number(existingRow.product_revenue) || 0) > 0 ||
          (Number(existingRow.total_invested) || 0) > 0 ||
          (Number(existingRow.total_commission_earned) || 0) > 0;
        const incomingPos =
          (Number(u.rechargeBalance) || 0) > 0 ||
          (Number(u.withdrawalBalance) || 0) > 0 ||
          (Number(u.productRevenue) || 0) > 0 ||
          (Number(u.totalInvested) || 0) > 0 ||
          (Number(u.totalCommissionEarned) || 0) > 0;

        const existingBalTs =
          parseDate(existingRow.balance_updated_at || parsedExistingRaw?.balanceUpdatedAt) ||
          (existingPos ? parseDate(existingRow.updated_at) : 0);
        const incomingBalTs =
          parseDate(u.balanceUpdatedAt) ||
          (incomingPos || u.isExplicitZeroReset || (Array.isArray(u.explicitZeroWallets) && u.explicitZeroWallets.length > 0)
            ? parseDate(u.updatedAt)
            : 0);

        if (existingPos && !incomingPos && !u.isExplicitZeroReset && incomingBalTs <= existingBalTs) {
          continue;
        }
        if (existingBalTs > 0 && (incomingBalTs === 0 || existingBalTs >= incomingBalTs)) {
          continue; // SQLite already has authoritative newer or equal financial record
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

// Dedicated function to atomically relink a user to an upliner in SQLite
export function relinkUserUplineInSql(
  targetIdentifier: string,
  uplineCode: string,
  uplineId?: string,
  uplineName?: string
): SqlUserRecord | null {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(targetIdentifier || '').trim();
  const cleanPhone = raw.replace(/\D/g, '').slice(-10);

  // First find the target user
  const target = db.prepare(`
    SELECT * FROM platform_users 
    WHERE id = ? OR phone = ?
    LIMIT 1
  `).get(raw, cleanPhone) as any;

  if (!target) return null;

  const code = uplineCode ? uplineCode.trim().toUpperCase() : null;
  const name = uplineName ? uplineName.trim() : null;
  const id = uplineId ? uplineId.trim() : null;
  const nowIso = new Date().toISOString();

  // Direct SQL update
  db.prepare(`
    UPDATE platform_users
    SET invited_by = ?,
        inviter_name = ?,
        inviter_id = ?,
        updated_at = ?
    WHERE id = ?
  `).run(code, name, id, nowIso, target.id);

  // Also update raw_json payload to keep embedded JSON synchronized
  try {
    const parsed = JSON.parse(target.raw_json || '{}');
    parsed.invitedBy = code;
    parsed.inviterName = name;
    parsed.inviterId = id;
    parsed.updatedAt = nowIso;
    db.prepare(`UPDATE platform_users SET raw_json = ? WHERE id = ?`).run(
      JSON.stringify(parsed),
      target.id
    );
  } catch (e) {
    // ignore json parse errors
  }

  const updated = db.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id) as any;
  return updated ? mapSqlRowToUser(updated) : null;
}

// Dedicated function to atomically credit commission to a user in SQLite
export function creditUserCommissionInSql(
  userIdOrPhone: string,
  commissionAmount: number
): SqlUserRecord | null {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || '').trim();
  const cleanPhone = raw.replace(/\D/g, '').slice(-10);
  const amount = Number(commissionAmount) || 0;
  if (amount <= 0) return null;

  const target = db.prepare(`
    SELECT * FROM platform_users 
    WHERE id = ? OR (phone = ? AND length(?) = 10)
    LIMIT 1
  `).get(raw, cleanPhone, cleanPhone) as any;

  if (!target) return null;

  const newWithdrawal = Number((Number(target.withdrawal_balance || 0) + amount).toFixed(2));
  const newComm = Number((Number(target.total_commission_earned || 0) + amount).toFixed(2));
  const nowIso = new Date().toISOString();

  db.prepare(`
    UPDATE platform_users
    SET withdrawal_balance = ?,
        total_commission_earned = ?,
        balance_updated_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(newWithdrawal, newComm, nowIso, nowIso, target.id);

  try {
    const parsed = JSON.parse(target.raw_json || '{}');
    parsed.withdrawalBalance = newWithdrawal;
    parsed.totalCommissionEarned = newComm;
    parsed.isExplicitZeroReset = false;
    if (Array.isArray(parsed.explicitZeroWallets)) {
      parsed.explicitZeroWallets = parsed.explicitZeroWallets.filter(
        (w: string) => w !== 'withdrawalBalance' && w !== 'totalCommissionEarned'
      );
    }
    parsed.balanceUpdatedAt = nowIso;
    parsed.updatedAt = nowIso;
    db.prepare(`UPDATE platform_users SET raw_json = ? WHERE id = ?`).run(
      JSON.stringify(parsed),
      target.id
    );
  } catch (e) {}

  const updated = db.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id) as any;
  return updated ? mapSqlRowToUser(updated) : null;
}

// Dedicated function to update any wallet balance directly and atomically in SQLite
export function updateUserWalletBalanceInSql(
  userIdOrPhone: string,
  wallet: 'rechargeBalance' | 'withdrawalBalance' | 'productRevenue',
  newBalance: number
): SqlUserRecord | null {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || '').trim();
  const cleanPhone = raw.replace(/\D/g, '').slice(-10);
  const finalVal = Math.max(0, Number(newBalance) || 0);

  const colMap: Record<string, string> = {
    rechargeBalance: 'recharge_balance',
    withdrawalBalance: 'withdrawal_balance',
    productRevenue: 'product_revenue',
  };
  const col = colMap[wallet] || 'withdrawal_balance';

  const target = db.prepare(`
    SELECT * FROM platform_users 
    WHERE id = ? OR (phone = ? AND length(?) = 10)
    LIMIT 1
  `).get(raw, cleanPhone, cleanPhone) as any;

  if (!target) return null;

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE platform_users
    SET ${col} = ?,
        balance_updated_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(finalVal, nowIso, nowIso, target.id);

  try {
    const parsed = JSON.parse(target.raw_json || '{}');
    parsed[wallet] = finalVal;
    const prevZeros: string[] = Array.isArray(parsed.explicitZeroWallets) ? parsed.explicitZeroWallets : [];
    const zeroSet = new Set<string>(prevZeros);
    if (finalVal === 0) zeroSet.add(wallet);
    else zeroSet.delete(wallet);
    parsed.explicitZeroWallets = Array.from(zeroSet);
    parsed.isExplicitZeroReset = false;
    parsed.balanceUpdatedAt = nowIso;
    parsed.updatedAt = nowIso;
    db.prepare(`UPDATE platform_users SET raw_json = ? WHERE id = ?`).run(
      JSON.stringify(parsed),
      target.id
    );
  } catch (e) {}

  const updated = db.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id) as any;
  return updated ? mapSqlRowToUser(updated) : null;
}

// Dedicated function to atomically credit daily dividend to withdrawal_balance + product_revenue in SQLite
export function creditUserDividendInSql(
  userIdOrPhone: string,
  dividendAmount: number
): SqlUserRecord | null {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || '').trim();
  const digits = raw.replace(/\D/g, '');
  const cleanPhone = digits.length >= 10 ? digits.slice(-10) : '';
  const amount = Number(dividendAmount) || 0;
  if (amount <= 0) return null;

  let target = db.prepare(`
    SELECT * FROM platform_users
    WHERE is_deleted = 0 AND id = ?
    LIMIT 1
  `).get(raw) as any;

  if (!target && cleanPhone.length === 10) {
    target = db.prepare(`
      SELECT * FROM platform_users
      WHERE is_deleted = 0
        AND (phone = ? OR substr(replace(replace(replace(phone, '+', ''), ' ', ''), '-', ''), -10) = ?)
      LIMIT 1
    `).get(cleanPhone, cleanPhone) as any;
  }

  if (!target) return null;

  const newWithdrawal = Number((Number(target.withdrawal_balance || 0) + amount).toFixed(2));
  const newRevenue = Number((Number(target.product_revenue || 0) + amount).toFixed(2));
  const nowIso = new Date().toISOString();

  let parsed: any = {};
  try {
    parsed = JSON.parse(target.raw_json || '{}');
  } catch {}
  parsed.withdrawalBalance = newWithdrawal;
  parsed.productRevenue = newRevenue;
  parsed.isExplicitZeroReset = false;
  if (Array.isArray(parsed.explicitZeroWallets)) {
    parsed.explicitZeroWallets = parsed.explicitZeroWallets.filter(
      (w: string) => w !== 'withdrawalBalance' && w !== 'productRevenue'
    );
  }
  parsed.balanceUpdatedAt = nowIso;
  parsed.updatedAt = nowIso;

  db.prepare(`
    UPDATE platform_users
    SET withdrawal_balance = ?,
        product_revenue = ?,
        raw_json = ?,
        balance_updated_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(newWithdrawal, newRevenue, JSON.stringify(parsed), nowIso, nowIso, target.id);

  const updated = db.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id) as any;
  return updated ? mapSqlRowToUser(updated) : null;
}

// Dedicated function to atomically add/adjust a wallet balance by delta in SQLite
export function creditUserWalletDeltaInSql(
  userIdOrPhone: string,
  wallet: 'rechargeBalance' | 'withdrawalBalance' | 'productRevenue',
  delta: number,
  extraUpdates?: { totalInvestedDelta?: number }
): SqlUserRecord | null {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || '').trim();
  const digits = raw.replace(/\D/g, '');
  const cleanPhone = digits.length >= 10 ? digits.slice(-10) : '';

  let target = db.prepare(`
    SELECT * FROM platform_users
    WHERE is_deleted = 0 AND id = ?
    LIMIT 1
  `).get(raw) as any;

  if (!target && cleanPhone.length === 10) {
    target = db.prepare(`
      SELECT * FROM platform_users
      WHERE is_deleted = 0
        AND (phone = ? OR substr(replace(replace(replace(phone, '+', ''), ' ', ''), '-', ''), -10) = ?)
      LIMIT 1
    `).get(cleanPhone, cleanPhone) as any;
  }

  if (!target) return null;

  const colMap: Record<string, string> = {
    rechargeBalance: 'recharge_balance',
    withdrawalBalance: 'withdrawal_balance',
    productRevenue: 'product_revenue',
  };
  const col = colMap[wallet] || 'recharge_balance';
  const nextVal = Math.max(0, Number(((Number(target[col]) || 0) + Number(delta || 0)).toFixed(2)));
  const nextInvested = extraUpdates?.totalInvestedDelta
    ? Math.max(0, Number(((Number(target.total_invested) || 0) + extraUpdates.totalInvestedDelta).toFixed(2)))
    : Number(target.total_invested) || 0;
  const nowIso = new Date().toISOString();

  let parsed: any = {};
  try {
    parsed = JSON.parse(target.raw_json || '{}');
  } catch {}
  parsed[wallet] = nextVal;
  if (extraUpdates?.totalInvestedDelta) {
    parsed.totalInvested = nextInvested;
  }
  const prevZeros: string[] = Array.isArray(parsed.explicitZeroWallets) ? parsed.explicitZeroWallets : [];
  const zeroSet = new Set<string>(prevZeros);
  if (nextVal === 0) zeroSet.add(wallet);
  else zeroSet.delete(wallet);
  if (extraUpdates?.totalInvestedDelta) {
    if (nextInvested === 0) zeroSet.add('totalInvested');
    else zeroSet.delete('totalInvested');
  }
  parsed.explicitZeroWallets = Array.from(zeroSet);
  parsed.isExplicitZeroReset = false;
  parsed.balanceUpdatedAt = nowIso;
  parsed.updatedAt = nowIso;

  db.prepare(`
    UPDATE platform_users
    SET ${col} = ?,
        total_invested = ?,
        raw_json = ?,
        balance_updated_at = ?,
        updated_at = ?
    WHERE id = ?
  `).run(nextVal, nextInvested, JSON.stringify(parsed), nowIso, nowIso, target.id);

  const updated = db.prepare(`SELECT * FROM platform_users WHERE id = ?`).get(target.id) as any;
  return updated ? mapSqlRowToUser(updated) : null;
}

// Dedicated function to update total referrals count for a user in SQLite (NEVER bump updated_at or balance_updated_at)
export function updateUserReferralsInSql(
  userIdOrPhone: string,
  referralCount: number
): void {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const raw = String(userIdOrPhone || '').trim();
  const cleanPhone = raw.replace(/\D/g, '').slice(-10);
  const count = Math.max(0, Number(referralCount) || 0);

  db.prepare(`
    UPDATE platform_users
    SET total_referrals = ?
    WHERE id = ? OR (phone = ? AND length(?) = 10)
  `).run(count, raw, cleanPhone, cleanPhone);
}

// Reset all users' balances to 0 in SQLite
export function resetAllUsersBalancesInSql(resetIso?: string): void {
  const db = getSqliteDb();
  initSqliteUsersTable();
  const nowIso = resetIso || new Date().toISOString();
  db.prepare(`
    UPDATE platform_users
    SET recharge_balance = 0,
        withdrawal_balance = 0,
        product_revenue = 0,
        total_invested = 0,
        total_commission_earned = 0,
        balance_updated_at = ?,
        updated_at = ?
  `).run(nowIso, nowIso);

  const rows = db.prepare('SELECT id, raw_json FROM platform_users').all() as any[];
  const updateRawStmt = db.prepare('UPDATE platform_users SET raw_json = ? WHERE id = ?');
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.raw_json || '{}');
      parsed.rechargeBalance = 0;
      parsed.withdrawalBalance = 0;
      parsed.productRevenue = 0;
      parsed.totalInvested = 0;
      parsed.totalCommissionEarned = 0;
      parsed.isExplicitZeroReset = true;
      parsed.explicitZeroWallets = ['rechargeBalance', 'withdrawalBalance', 'productRevenue', 'totalInvested', 'totalCommissionEarned'];
      parsed.balanceUpdatedAt = nowIso;
      parsed.updatedAt = nowIso;
      updateRawStmt.run(JSON.stringify(parsed), r.id);
    } catch {}
  }
}
