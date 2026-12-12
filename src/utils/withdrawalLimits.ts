export const WITHDRAWAL_24H_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface WithdrawalLimitConfig {
  isDailyWithdrawalLimitEnabled?: boolean;
  maxWithdrawal24h?: number;
  maxWithdrawalsPer24h?: number;
  minWithdrawal?: number;
}

export interface RecentWithdrawalEntry {
  id: string;
  amount: number;
  createdAtMs: number;
  status: string;
}

export interface WithdrawalLimitStatus {
  enabled: boolean;
  maxAmount24h: number;
  maxCount24h: number;
  usedAmount24h: number;
  remainingAmount24h: number | null;
  usedCount24h: number;
  remainingCount24h: number | null;
  isLocked: boolean;
  lockReason: 'amount' | 'count' | null;
  nextUnlockAt: number | null;
  retryAfterMs: number;
  recentWithdrawals: RecentWithdrawalEntry[];
}

export interface WithdrawalLimitValidationResult {
  allowed: boolean;
  error?: string;
  lockReason?: 'amount' | 'count';
  nextUnlockAt?: number | null;
  retryAfterMs?: number;
}

export function resolveWithdrawalTxTimestampMs(tx: any): number {
  if (!tx) return 0;

  if (typeof tx.createdAt === 'number' && Number.isFinite(tx.createdAt) && tx.createdAt > 1e11) {
    return tx.createdAt;
  }

  if (typeof tx.createdAt === 'string' && tx.createdAt.trim()) {
    const asNum = Number(tx.createdAt.trim());
    if (Number.isFinite(asNum) && asNum > 1e11) return asNum;
    const parsed = Date.parse(tx.createdAt);
    if (Number.isFinite(parsed) && parsed > 1e11) return parsed;
  }

  const txId = String(tx.id || '').trim();
  const idMatch = txId.match(/^tx-(\d{13})/);
  if (idMatch?.[1]) {
    const parsedIdTs = Number(idMatch[1]);
    if (Number.isFinite(parsedIdTs) && parsedIdTs > 1e11) return parsedIdTs;
  }

  if (typeof tx.timestamp === 'string' && tx.timestamp.trim()) {
    const parsedTs = Date.parse(tx.timestamp);
    if (Number.isFinite(parsedTs) && parsedTs > 1e11) return parsedTs;
  }

  return 0;
}

export function formatShortCooldown(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSec = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${Math.max(1, seconds)}s`;
}

export function formatCountdownClock(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSec = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}

export function evaluateWithdrawal24hLimit(
  transactions: any[],
  targetUserId: string | undefined | null,
  targetPhone: string | undefined | null,
  config: WithdrawalLimitConfig,
  nowMs: number = Date.now()
): WithdrawalLimitStatus {
  const isEnabledFlag = Boolean(config?.isDailyWithdrawalLimitEnabled);
  const rawMaxAmount = Number(config?.maxWithdrawal24h);
  const maxAmount24h = Number.isFinite(rawMaxAmount) && rawMaxAmount > 0 ? Number(rawMaxAmount.toFixed(2)) : 0;
  const rawMaxCount = Number(config?.maxWithdrawalsPer24h);
  const maxCount24h = Number.isFinite(rawMaxCount) && rawMaxCount > 0 ? Math.floor(rawMaxCount) : 0;
  const rawMinWth = Number(config?.minWithdrawal);
  const minWth = Number.isFinite(rawMinWth) && rawMinWth > 0 ? rawMinWth : 2;

  const active = isEnabledFlag && (maxAmount24h > 0 || maxCount24h > 0);

  const cleanUserId = String(targetUserId || '').trim();
  const cleanPhoneDigits = String(targetPhone || '').replace(/\D/g, '').slice(-10);

  const matchesUser = (tx: any): boolean => {
    if (!tx || tx.type !== 'withdraw') return false;
    const txUid = String(tx.userId || '').trim();
    const txUidDigits = txUid.replace(/\D/g, '').slice(-10);
    const txPhoneDigits = String(tx.phone || '').replace(/\D/g, '').slice(-10);

    if (cleanUserId && txUid === cleanUserId) return true;
    if (cleanPhoneDigits.length === 10) {
      if (txUid === cleanPhoneDigits || txUidDigits === cleanPhoneDigits || txPhoneDigits === cleanPhoneDigits) {
        return true;
      }
    }
    return false;
  };

  const seenIds = new Set<string>();
  const seenRefs = new Set<string>();
  const recentWithdrawals: RecentWithdrawalEntry[] = [];

  for (const tx of Array.isArray(transactions) ? transactions : []) {
    if (!matchesUser(tx)) continue;

    const status = String(tx.status || '').toLowerCase().trim();
    if (status === 'rejected' || status === 'failed' || status === 'cancelled' || status === 'canceled') {
      continue;
    }

    const txId = String(tx.id || '').trim();
    const txRef = String(tx.referenceNo || '').trim();
    if (txId && seenIds.has(txId)) continue;
    if (txRef && seenRefs.has(txRef)) continue;

    const createdAtMs = resolveWithdrawalTxTimestampMs(tx);
    if (!createdAtMs) continue;
    if (nowMs - createdAtMs >= WITHDRAWAL_24H_WINDOW_MS) continue;
    if (createdAtMs > nowMs + 60_000) continue;

    const amt = Number(tx.amount);
    if (!Number.isFinite(amt) || amt <= 0) continue;

    if (txId) seenIds.add(txId);
    if (txRef) seenRefs.add(txRef);

    recentWithdrawals.push({
      id: txId || txRef || `w-${createdAtMs}`,
      amount: Number(amt.toFixed(2)),
      createdAtMs,
      status: status || 'processing',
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
      recentWithdrawals,
    };
  }

  const remainingAmount24h =
    maxAmount24h > 0 ? Math.max(0, Number((maxAmount24h - usedAmount24h).toFixed(2))) : null;
  const remainingCount24h = maxCount24h > 0 ? Math.max(0, maxCount24h - usedCount24h) : null;

  const findUnlockTimeForNeededAmount = (neededAmt: number): number | null => {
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
  const countUnlockAt =
    countLocked && recentWithdrawals.length > 0
      ? recentWithdrawals[0].createdAtMs + WITHDRAWAL_24H_WINDOW_MS
      : null;

  const minNeededToWithdraw = maxAmount24h > 0 ? Math.min(minWth, maxAmount24h) : minWth;
  const amountLocked =
    maxAmount24h > 0 && remainingAmount24h !== null && (remainingAmount24h <= 0 || remainingAmount24h + 1e-6 < minNeededToWithdraw);
  const amountUnlockAt = amountLocked ? findUnlockTimeForNeededAmount(minNeededToWithdraw) : null;

  const isLocked = countLocked || amountLocked;
  const lockReason: 'amount' | 'count' | null = countLocked ? 'count' : amountLocked ? 'amount' : null;

  let nextUnlockAt: number | null = null;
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
    recentWithdrawals,
  };
}

export function validateWithdrawalAgainst24hLimit(
  status: WithdrawalLimitStatus,
  requestedAmount: number,
  minWithdrawal: number = 2,
  nowMs: number = Date.now()
): WithdrawalLimitValidationResult {
  if (!status.enabled) {
    return { allowed: true };
  }

  if (status.maxCount24h > 0 && status.usedCount24h >= status.maxCount24h) {
    const unlockAt =
      status.nextUnlockAt ||
      (status.recentWithdrawals[0] ? status.recentWithdrawals[0].createdAtMs + WITHDRAWAL_24H_WINDOW_MS : null);
    const waitMs = unlockAt ? Math.max(0, unlockAt - nowMs) : WITHDRAWAL_24H_WINDOW_MS;
    return {
      allowed: false,
      lockReason: 'count',
      nextUnlockAt: unlockAt,
      retryAfterMs: waitMs,
      error: `24-hour withdrawal limit reached (${status.usedCount24h}/${status.maxCount24h} withdrawal${status.maxCount24h === 1 ? '' : 's'} used). You can place your next withdrawal after ${formatShortCooldown(waitMs)}.`,
    };
  }

  if (status.maxAmount24h > 0 && status.remainingAmount24h !== null) {
    if (requestedAmount > status.maxAmount24h + 1e-6) {
      return {
        allowed: false,
        lockReason: 'amount',
        nextUnlockAt: status.nextUnlockAt,
        retryAfterMs: status.retryAfterMs,
        error: `Maximum withdrawal allowed in 24 hours is $${status.maxAmount24h.toFixed(2)}. Please enter $${status.maxAmount24h.toFixed(2)} or less.`,
      };
    }

    if (requestedAmount > status.remainingAmount24h + 1e-6) {
      let freed = 0;
      let unlockAt: number | null = status.nextUnlockAt;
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
          lockReason: 'amount',
          nextUnlockAt: unlockAt,
          retryAfterMs: waitMs,
          error: `Remaining 24-hour withdrawal limit is $${status.remainingAmount24h.toFixed(2)} (Used $${status.usedAmount24h.toFixed(2)} / $${status.maxAmount24h.toFixed(2)}). Withdraw up to $${status.remainingAmount24h.toFixed(2)} now or wait ${formatShortCooldown(waitMs)} for the next 24-hour cycle.`,
        };
      }

      return {
        allowed: false,
        lockReason: 'amount',
        nextUnlockAt: unlockAt,
        retryAfterMs: waitMs,
        error: `24-hour withdrawal limit of $${status.maxAmount24h.toFixed(2)} reached (Used $${status.usedAmount24h.toFixed(2)}). You can place your next withdrawal after ${formatShortCooldown(waitMs)}.`,
      };
    }
  }

  return { allowed: true };
}
