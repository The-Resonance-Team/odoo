// Pure sale.order.line extensions of sale_loyalty (sale_order_line.py:19-178).
// The recordsets, domains, writes and unlink orchestration stay with the
// caller.

export function computeIsRewardLine(rewardId: bigint | null): boolean {
  return rewardId !== null;
}

export interface RewardLineSplit<Line> {
  readonly rewardLines: readonly Line[];
  readonly regularLines: readonly Line[];
}

/**
 * _compute_name / _compute_discount / _compute_tax_ids: the reward lines are
 * split off and the super computation only runs on the others.
 */
export function splitRewardLines<Line extends { readonly rewardId: bigint | null }>(
  lines: readonly Line[],
): RewardLineSplit<Line> {
  return {
    rewardLines: lines.filter((line) => line.rewardId !== null),
    regularLines: lines.filter((line) => line.rewardId === null),
  };
}

/**
 * _prepare_base_line_for_taxes_computation: a discount reward line carries the
 * 'loyalty_discount' special type.
 */
export function computeBaseLineSpecialType(
  rewardType: string | null,
): 'loyalty_discount' | undefined {
  return rewardType === 'discount' ? 'loyalty_discount' : undefined;
}

/**
 * _get_display_price: a non-product reward line keeps the promotion's price
 * unit, as its generated product has no list price.
 */
export function computeRewardDisplayPrice(input: {
  readonly isRewardLine: boolean;
  readonly rewardType: string | null;
  readonly priceUnit: number;
  readonly regularDisplayPrice: number;
}): number {
  if (input.isRewardLine && input.rewardType !== 'product') return input.priceUnit;
  return input.regularDisplayPrice;
}

/** _can_be_invoiced_alone: a reward line is never invoiced alone. */
export function canBeInvoicedAlone(input: {
  readonly baseResult: boolean;
  readonly isRewardLine: boolean;
}): boolean {
  return input.baseResult && !input.isRewardLine;
}

/** _is_discount_line: also a discount reward line. */
export function isDiscountLine(input: {
  readonly baseResult: boolean;
  readonly rewardType: string | null;
}): boolean {
  return input.baseResult || input.rewardType === 'discount';
}

export interface LoyaltyResetValues {
  readonly pointsCost: 0;
  readonly priceUnit: 0;
  readonly technicalPriceUnit: 0;
  readonly couponId?: null;
  readonly rewardId?: null;
}

/**
 * _reset_loyalty: the line no longer impacts reward computation; a complete
 * reset also drops the coupon and the reward.
 */
export function computeLoyaltyResetValues(complete: boolean): LoyaltyResetValues {
  return {
    pointsCost: 0,
    priceUnit: 0,
    technicalPriceUnit: 0,
    ...(complete ? { couponId: null, rewardId: null } : {}),
  };
}

export interface RewardLineKeySource {
  readonly rewardId: bigint | null;
  readonly couponId: bigint | null;
  readonly rewardIdentifierCode: string | null;
}

export interface RewardLineKey {
  readonly rewardId: bigint;
  readonly couponId: bigint | null;
  readonly rewardIdentifierCode: string | null;
}

function rewardLineKey(rewardId: bigint, couponId: bigint | null, code: string | null): string {
  return `${rewardId}:${couponId ?? ''}:${code ?? ''}`;
}

/** The unique (reward, coupon, reward identifier) keys of the reward lines. */
export function computeRewardLineKeys(lines: readonly RewardLineKeySource[]): RewardLineKey[] {
  const seen = new Set<string>();
  const keys: RewardLineKey[] = [];
  for (const line of lines) {
    if (line.rewardId === null) continue;
    const key = rewardLineKey(line.rewardId, line.couponId, line.rewardIdentifierCode);
    if (seen.has(key)) continue;
    seen.add(key);
    keys.push({
      rewardId: line.rewardId,
      couponId: line.couponId,
      rewardIdentifierCode: line.rewardIdentifierCode,
    });
  }
  return keys;
}

/** The lines of the order that share a reward key with the unlinked lines. */
export function selectRelatedRewardLineIds<
  Line extends RewardLineKeySource & { readonly id: bigint },
>(lines: readonly Line[], keys: readonly RewardLineKey[]): bigint[] {
  const wanted = new Set(
    keys.map((key) => rewardLineKey(key.rewardId, key.couponId, key.rewardIdentifierCode)),
  );
  return lines
    .filter(
      (line) =>
        line.rewardId !== null &&
        wanted.has(rewardLineKey(line.rewardId, line.couponId, line.rewardIdentifierCode)),
    )
    .map((line) => line.id);
}

export interface ConfirmedCouponLine {
  readonly orderId: bigint;
  readonly couponId: bigint | null;
  readonly pointsCost: number;
  readonly state: string;
}

/**
 * The create() pairs of _recompute_loyalty_history: a confirmed line with a
 * coupon and a cost needs its (order, coupon) history rebuilt.
 */
export function computeCreateHistoryPairs(
  lines: readonly ConfirmedCouponLine[],
): [bigint, bigint][] {
  const pairs = new Map<string, [bigint, bigint]>();
  for (const line of lines) {
    if (line.couponId === null || !line.pointsCost || line.state !== 'sale') continue;
    pairs.set(`${line.orderId}:${line.couponId}`, [line.orderId, line.couponId]);
  }
  return [...pairs.values()];
}

export interface PointsCostWriteLine extends ConfirmedCouponLine {
  readonly id: bigint;
}

/**
 * The write() pairs of _recompute_loyalty_history: when points_cost changes on
 * a confirmed line, both the previous and the new coupon are rebuilt.
 */
export function computePointsCostWritePairs(input: {
  readonly previous: ReadonlyMap<
    bigint,
    { readonly pointsCost: number; readonly couponId: bigint | null }
  >;
  readonly lines: readonly PointsCostWriteLine[];
}): [bigint, bigint][] {
  const pairs = new Map<string, [bigint, bigint]>();
  for (const line of input.lines) {
    const previous = input.previous.get(line.id);
    if (previous === undefined) continue;
    if (line.state !== 'sale') continue;
    if (line.pointsCost === previous.pointsCost && line.couponId === previous.couponId) continue;
    if (previous.couponId !== null) {
      pairs.set(`${line.orderId}:${previous.couponId}`, [line.orderId, previous.couponId]);
    }
    if (line.couponId !== null && line.couponId !== previous.couponId) {
      pairs.set(`${line.orderId}:${line.couponId}`, [line.orderId, line.couponId]);
    }
  }
  return [...pairs.values()];
}

/** _sellable_lines_domain: reward lines are not sellable. */
export function isSellableLine(rewardId: bigint | null): boolean {
  return rewardId === null;
}

/** _can_be_edited_on_portal: a reward line is not editable. */
export function canBeEditedOnPortal(input: {
  readonly baseResult: boolean;
  readonly isRewardLine: boolean;
}): boolean {
  return input.baseResult && !input.isRewardLine;
}

/**
 * The static list patch (sale_order_static_list.js): do not propagate the
 * quantity of a reward line.
 */
export function shouldPropagateQuantity(input: {
  readonly baseResult: boolean;
  readonly isRewardLine: boolean;
}): boolean {
  return input.baseResult && !input.isRewardLine;
}
