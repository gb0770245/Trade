export interface ProductRuleInput {
  id: string;
  name?: string;
  retailName?: string;
  maxPurchasePerUser?: number;
  blockIfHasAnyOrder?: boolean;
  blocksOneLimitProducts?: boolean;
  isFlashSale?: boolean;
  flashSaleLabel?: string;
  flashSaleStartAt?: number | null;
  flashSaleEndAt?: number | null;
  flashSaleTotalSlots?: number;
  flashSaleSoldCount?: number;
  soldCount?: number;
}

export interface OrderRuleInput {
  id?: string;
  productId?: string;
  productName?: string;
  status?: string;
}

export type FlashSalePhase = 'none' | 'upcoming' | 'live' | 'ended' | 'sold_out';

export interface FlashSaleEvaluation {
  isFlashSale: boolean;
  phase: FlashSalePhase;
  label: string;
  startAt: number | null;
  endAt: number | null;
  remainingMs: number;
  formattedCountdown: string;
  totalSlots: number;
  soldSlots: number;
  remainingSlots: number | null;
  progressPercent: number;
  isPurchasable: boolean;
}

export interface ProductPurchaseEligibility {
  allowed: boolean;
  reasonCode:
    | 'OK'
    | 'PURCHASE_LIMIT_REACHED'
    | 'BLOCKED_HAS_ANY_ORDER'
    | 'BLOCKED_BY_OTHER_ORDER'
    | 'FLASH_SALE_NOT_STARTED'
    | 'FLASH_SALE_EXPIRED'
    | 'FLASH_SALE_SOLD_OUT';
  reasonMessage: string;
  shortLabel: string;
  maxPurchasePerUser: number;
  userBoughtCount: number;
  blockingProductName?: string;
  flashSale: FlashSaleEvaluation;
}

export function formatFlashCountdown(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(safeMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

export function evaluateFlashSaleStatus(
  product: ProductRuleInput | null | undefined,
  nowMs: number = Date.now(),
  overrideSoldSlots?: number
): FlashSaleEvaluation {
  const isFlashSale = Boolean(product?.isFlashSale);
  const label = String(product?.flashSaleLabel || 'Flash Sale').trim() || 'Flash Sale';
  const startAtRaw = product?.flashSaleStartAt !== undefined && product?.flashSaleStartAt !== null && Number(product.flashSaleStartAt) > 0
    ? Number(product.flashSaleStartAt)
    : null;
  const endAtRaw = product?.flashSaleEndAt !== undefined && product?.flashSaleEndAt !== null && Number(product.flashSaleEndAt) > 0
    ? Number(product.flashSaleEndAt)
    : null;
  const totalSlots = Math.max(0, Math.floor(Number(product?.flashSaleTotalSlots) || 0));
  const soldSlots = Math.max(
    0,
    Math.floor(
      overrideSoldSlots !== undefined
        ? Number(overrideSoldSlots) || 0
        : Number(product?.flashSaleSoldCount ?? 0) || 0
    )
  );
  const remainingSlots = totalSlots > 0 ? Math.max(0, totalSlots - soldSlots) : null;
  const progressPercent =
    totalSlots > 0 ? Math.min(100, Math.round((soldSlots / totalSlots) * 100)) : 0;

  if (!isFlashSale) {
    return {
      isFlashSale: false,
      phase: 'none',
      label,
      startAt: null,
      endAt: null,
      remainingMs: 0,
      formattedCountdown: '00:00:00',
      totalSlots: 0,
      soldSlots: 0,
      remainingSlots: null,
      progressPercent: 0,
      isPurchasable: true,
    };
  }

  if (startAtRaw && nowMs < startAtRaw) {
    const remainingMs = startAtRaw - nowMs;
    return {
      isFlashSale: true,
      phase: 'upcoming',
      label,
      startAt: startAtRaw,
      endAt: endAtRaw,
      remainingMs,
      formattedCountdown: formatFlashCountdown(remainingMs),
      totalSlots,
      soldSlots,
      remainingSlots,
      progressPercent,
      isPurchasable: false,
    };
  }

  if (endAtRaw && nowMs >= endAtRaw) {
    return {
      isFlashSale: true,
      phase: 'ended',
      label,
      startAt: startAtRaw,
      endAt: endAtRaw,
      remainingMs: 0,
      formattedCountdown: '00:00:00',
      totalSlots,
      soldSlots,
      remainingSlots,
      progressPercent,
      isPurchasable: false,
    };
  }

  if (totalSlots > 0 && soldSlots >= totalSlots) {
    const remainingMs = endAtRaw ? Math.max(0, endAtRaw - nowMs) : 0;
    return {
      isFlashSale: true,
      phase: 'sold_out',
      label,
      startAt: startAtRaw,
      endAt: endAtRaw,
      remainingMs,
      formattedCountdown: formatFlashCountdown(remainingMs),
      totalSlots,
      soldSlots,
      remainingSlots: 0,
      progressPercent: 100,
      isPurchasable: false,
    };
  }

  const remainingMs = endAtRaw ? Math.max(0, endAtRaw - nowMs) : 0;
  return {
    isFlashSale: true,
    phase: 'live',
    label,
    startAt: startAtRaw,
    endAt: endAtRaw,
    remainingMs,
    formattedCountdown: formatFlashCountdown(remainingMs),
    totalSlots,
    soldSlots,
    remainingSlots,
    progressPercent,
    isPurchasable: true,
  };
}

/**
 * Evaluates whether a user is allowed to purchase a given product based on:
 * 0. Scheduled Flash Sale countdown window & limited global slots
 * 1. Per-user product purchase limit (`maxPurchasePerUser`)
 * 2. Product-level "Block if user already bought ANY order" (`blockIfHasAnyOrder`)
 * 3. Cross-order rule: If user already bought an order configured with `blocksOneLimitProducts`,
 *    they cannot buy any product that has a 1-time limit (`maxPurchasePerUser === 1`).
 */
export function evaluateProductPurchaseEligibility(
  targetProduct: ProductRuleInput,
  allProducts: ProductRuleInput[],
  userOrders: OrderRuleInput[],
  nowMs: number = Date.now(),
  overrideFlashSoldSlots?: number
): ProductPurchaseEligibility {
  const cleanTargetId = String(targetProduct?.id || '').trim();
  const targetTitle = String(targetProduct?.name || targetProduct?.retailName || 'this product').trim();
  const maxPurchasePerUser = Math.max(0, Math.floor(Number(targetProduct?.maxPurchasePerUser) || 0));
  const flashSale = evaluateFlashSaleStatus(targetProduct, nowMs, overrideFlashSoldSlots);

  const activeOrders = (Array.isArray(userOrders) ? userOrders : []).filter((o) => {
    if (!o) return false;
    const status = String(o.status || 'active').toLowerCase();
    return status !== 'cancelled';
  });

  const userBoughtCount = activeOrders.filter(
    (o) => String(o.productId || '').trim() === cleanTargetId
  ).length;

  // Rule 0: Flash Sale window & limited slots enforcement
  if (flashSale.isFlashSale) {
    if (flashSale.phase === 'upcoming') {
      return {
        allowed: false,
        reasonCode: 'FLASH_SALE_NOT_STARTED',
        reasonMessage: `"${targetTitle}" flash sale has not started yet! Starts in ${flashSale.formattedCountdown}.`,
        shortLabel: `Starts in ${flashSale.formattedCountdown}`,
        maxPurchasePerUser,
        userBoughtCount,
        flashSale,
      };
    }
    if (flashSale.phase === 'ended') {
      return {
        allowed: false,
        reasonCode: 'FLASH_SALE_EXPIRED',
        reasonMessage: `"${targetTitle}" flash sale has ended and is no longer available for purchase.`,
        shortLabel: 'Flash Sale Ended',
        maxPurchasePerUser,
        userBoughtCount,
        flashSale,
      };
    }
    if (flashSale.phase === 'sold_out') {
      return {
        allowed: false,
        reasonCode: 'FLASH_SALE_SOLD_OUT',
        reasonMessage: `"${targetTitle}" flash sale is SOLD OUT! All ${flashSale.totalSlots} limited slots have been claimed.`,
        shortLabel: 'Sold Out (0 Slots)',
        maxPurchasePerUser,
        userBoughtCount,
        flashSale,
      };
    }
  }

  // Rule 1: Direct per-user purchase cap on this product
  if (maxPurchasePerUser > 0 && userBoughtCount >= maxPurchasePerUser) {
    return {
      allowed: false,
      reasonCode: 'PURCHASE_LIMIT_REACHED',
      reasonMessage: `Purchase limit reached! You can buy "${targetTitle}" maximum ${maxPurchasePerUser} time${
        maxPurchasePerUser > 1 ? 's' : ''
      } per account (already bought ${userBoughtCount}/${maxPurchasePerUser}).`,
      shortLabel: `Limit Reached (${userBoughtCount}/${maxPurchasePerUser})`,
      maxPurchasePerUser,
      userBoughtCount,
      flashSale,
    };
  }

  // Rule 2: Target product itself blocks users who already bought ANY order
  if (Boolean(targetProduct?.blockIfHasAnyOrder) && activeOrders.length > 0) {
    return {
      allowed: false,
      reasonCode: 'BLOCKED_HAS_ANY_ORDER',
      reasonMessage: `Not eligible! You already have an active/past order on this account, so "${targetTitle}" cannot be purchased.`,
      shortLabel: 'Locked (Already Bought Order)',
      maxPurchasePerUser,
      userBoughtCount,
      flashSale,
    };
  }

  // Rule 3: Target product has 1-time limit (`maxPurchasePerUser === 1`) AND user already bought
  // an order whose product has `blocksOneLimitProducts === true`
  if (maxPurchasePerUser === 1 && activeOrders.length > 0) {
    const productById = new Map<string, ProductRuleInput>();
    for (const p of Array.isArray(allProducts) ? allProducts : []) {
      if (p && p.id) {
        productById.set(String(p.id).trim(), p);
      }
    }

    const blockingOrder = activeOrders.find((o) => {
      const oProdId = String(o.productId || '').trim();
      if (!oProdId) return false;
      const prodMeta = productById.get(oProdId);
      return Boolean(prodMeta?.blocksOneLimitProducts);
    });

    if (blockingOrder) {
      const blockingProd = productById.get(String(blockingOrder.productId || '').trim());
      const blockingName = String(
        blockingProd?.name || blockingOrder.productName || 'another order'
      ).trim();
      return {
        allowed: false,
        reasonCode: 'BLOCKED_BY_OTHER_ORDER',
        reasonMessage: `Not eligible! Because you already bought "${blockingName}", you cannot buy 1-limit product "${targetTitle}".`,
        shortLabel: 'Locked (1-Limit Blocked)',
        maxPurchasePerUser,
        userBoughtCount,
        blockingProductName: blockingName,
        flashSale,
      };
    }
  }

  return {
    allowed: true,
    reasonCode: 'OK',
    reasonMessage: '',
    shortLabel: '',
    maxPurchasePerUser,
    userBoughtCount,
    flashSale,
  };
}
