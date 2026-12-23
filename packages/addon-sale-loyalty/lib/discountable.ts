// Discountable amount decisions of sale_loyalty: _discountable_amount
// (sale_order.py:382-416), _discountable_cheapest (:520-538) and
// _discountable_specific (:556-654). The tax engine (account.tax compute_all,
// _add_tax_details_in_base_lines, _round_base_lines_tax_details,
// _aggregate_base_lines_tax_details) stays with the caller; these functions
// consume its per-line output.

export interface DiscountableLine {
  readonly id: bigint;
  readonly priceUnit: number;
  readonly productUomQty: number;
  readonly priceTotal: number;
  readonly discount: number;
  /** Identity of line.tax_ids.filtered(amount_type != 'fixed'). */
  readonly taxKey: string;
}

export interface DiscountableTaxData {
  readonly totalExcluded: number;
  readonly taxes: readonly { readonly id: bigint; readonly amount: number }[];
}

export interface DiscountableAmountLine {
  readonly line: DiscountableLine;
  /** line.reward_id */
  readonly rewardId: bigint | null;
  /** line.tax_ids.compute_all(...)'s result for the line. */
  readonly taxData: DiscountableTaxData;
}

export interface DiscountableAmountInput {
  readonly lines: readonly DiscountableAmountLine[];
  /** The rewards already applied that must be ignored. */
  readonly ignoredRewardIds: readonly bigint[];
  /** account.tax ids whose amount_type is not 'fixed'. */
  readonly nonFixedTaxIds: readonly bigint[];
}

/**
 * _discountable_amount: the total excluded amount plus the non-fixed tax
 * totals of every priced line, ignoring the given rewards' lines.
 */
export function computeDiscountableAmount(input: DiscountableAmountInput): number {
  const nonFixed = new Set(input.nonFixedTaxIds);
  let discountable = 0;
  for (const { line, rewardId, taxData } of input.lines) {
    if (rewardId !== null && input.ignoredRewardIds.includes(rewardId)) continue;
    if (!line.productUomQty || !line.priceUnit) continue;
    discountable += taxData.totalExcluded;
    for (const tax of taxData.taxes) {
      if (nonFixed.has(tax.id)) discountable += tax.amount;
    }
  }
  return discountable;
}

export interface DiscountableCheapestResult {
  readonly discountable: number;
  readonly perTax: ReadonlyMap<string, number>;
}

/**
 * _discountable_cheapest: the price per unit of the cheapest line and, per
 * non-fixed tax group, the untaxed line amount. null is Odoo's (False, False).
 */
export function computeDiscountableCheapest(
  cheapestLine: readonly DiscountableLine[],
): DiscountableCheapestResult | null {
  if (cheapestLine.length === 0) return null;
  let discountable = 0;
  const perTax = new Map<string, number>();
  for (const line of cheapestLine) {
    discountable += line.priceTotal / line.productUomQty;
    perTax.set(
      line.taxKey,
      (perTax.get(line.taxKey) ?? 0) + line.priceUnit * (1 - (line.discount || 0) / 100),
    );
  }
  return { discountable, perTax };
}

export interface SpecificDiscountGroupLine {
  readonly id: bigint;
  readonly taxKey: string;
  readonly priceTotal: number;
}

export interface SpecificDiscountGroup {
  /** The already applied reward lines of this reward. */
  readonly lines: readonly SpecificDiscountGroupLine[];
  readonly rewardType: string;
  readonly discountApplicability: string;
  readonly discountMode: string;
  readonly discount: number;
  readonly isPaymentProgram: boolean;
  /** The tax key of lines.tax_ids.filtered(amount_type != 'fixed'). */
  readonly taxKey: string;
  /** sale.order.line._get_specific_discountable_lines(line_reward). */
  readonly discountedLineIds: readonly bigint[];
  /** sale.order.line._cheapest_line(line_reward). */
  readonly cheapestLineIds: readonly bigint[];
}

export interface DiscountableSpecificInput {
  readonly linesToDiscount: readonly DiscountableLine[];
  /** order.order_line - _get_no_effect_on_threshold_lines(). */
  readonly orderLines: readonly DiscountableLine[];
  /** The already applied discount reward lines, grouped by reward. */
  readonly discountGroups: readonly SpecificDiscountGroup[];
  readonly rewardLineIds: readonly bigint[];
}

export interface DiscountableSpecificResult {
  readonly discountable: number;
  readonly perTax: ReadonlyMap<string, number>;
}

/**
 * _discountable_specific: replays the already applied discounts on the
 * remaining amount of every line, then returns the amount still discountable
 * and its share per tax group. A cheapest discount reuses the first computed
 * cheapest line, as in Odoo.
 */
export function computeDiscountableSpecific(
  input: DiscountableSpecificInput,
): DiscountableSpecificResult {
  const lineById = new Map(input.orderLines.map((line) => [line.id, line]));
  const linesToDiscount = new Set(input.linesToDiscount.map((line) => line.id));
  const rewardLineIds = new Set(input.rewardLineIds);
  const orderLines = input.orderLines.filter((line) => !rewardLineIds.has(line.id));
  const remainingAmountPerLine = new Map<bigint, number>();
  for (const line of input.orderLines) {
    if (!line.productUomQty || !line.priceTotal) continue;
    remainingAmountPerLine.set(line.id, line.priceTotal);
  }

  let cheapestLineIds: readonly bigint[] | null = null;
  for (const group of input.discountGroups) {
    let discountedLines: readonly DiscountableLine[];
    if (group.discountApplicability === 'cheapest') {
      cheapestLineIds = cheapestLineIds ?? group.cheapestLineIds;
      discountedLines = cheapestLineIds
        .map((id) => lineById.get(id))
        .filter((line): line is DiscountableLine => line !== undefined);
    } else if (group.discountApplicability === 'specific') {
      const ids = new Set(group.discountedLineIds);
      discountedLines = orderLines.filter((line) => ids.has(line.id));
    } else {
      discountedLines = orderLines;
    }
    if (discountedLines.length === 0) continue;
    const commonLines = discountedLines.filter((line) => linesToDiscount.has(line.id));
    const nonCommonLines = discountedLines.filter((line) => !linesToDiscount.has(line.id));
    if (group.discountMode === 'percent') {
      for (const line of discountedLines) {
        const current = remainingAmountPerLine.get(line.id) ?? 0;
        const factor =
          group.discountApplicability === 'cheapest'
            ? 1 - group.discount / 100 / line.productUomQty
            : 1 - group.discount / 100;
        remainingAmountPerLine.set(line.id, current * factor);
      }
    } else {
      const discountedAmounts = new Map<string, number>();
      for (const line of group.lines) {
        discountedAmounts.set(line.taxKey, Math.abs(line.priceTotal));
      }
      for (const line of [...nonCommonLines, ...commonLines]) {
        const key = group.isPaymentProgram ? group.taxKey : line.taxKey;
        const discountedAmount = discountedAmounts.get(key) ?? 0;
        if (discountedAmount === 0) continue;
        const remaining = remainingAmountPerLine.get(line.id) ?? 0;
        const consumed = Math.min(remaining, discountedAmount);
        discountedAmounts.set(key, discountedAmount - consumed);
        remainingAmountPerLine.set(line.id, remaining - consumed);
      }
    }
  }

  let discountable = 0;
  const perTax = new Map<string, number>();
  for (const line of input.linesToDiscount) {
    const remaining = remainingAmountPerLine.get(line.id) ?? 0;
    discountable += remaining;
    const lineDiscountable = line.priceUnit * line.productUomQty * (1 - (line.discount || 0) / 100);
    if (line.priceTotal) {
      perTax.set(
        line.taxKey,
        (perTax.get(line.taxKey) ?? 0) + lineDiscountable * (remaining / line.priceTotal),
      );
    }
  }
  return { discountable, perTax };
}

export interface CheapestLineCandidate {
  readonly id: bigint;
  readonly rewardId: bigint | null;
  readonly comboItemId: bigint | null;
  readonly productUomQty: number;
  readonly priceUnit: number;
  /** line.product_id.filtered_domain(reward domain); ignored when the domain is true. */
  readonly matchesRewardDomain: boolean;
  /** line._get_lines_with_price() ids. */
  readonly pricedLineIds: readonly bigint[];
}

/**
 * _cheapest_line (sale_order.py:499-518): the price-bearing lines of the
 * cheapest eligible line. Reward lines, combo items, empty quantities and
 * prices are skipped, as are lines outside the reward domain (a true domain
 * matches everything). null is Odoo's False.
 */
export function selectCheapestLineIds(input: {
  readonly lines: readonly CheapestLineCandidate[];
  readonly rewardDomainIsTrue: boolean;
}): bigint[] | null {
  let cheapest: CheapestLineCandidate | null = null;
  for (const line of input.lines) {
    if (line.rewardId !== null || line.comboItemId !== null) continue;
    if (!line.productUomQty || !line.priceUnit) continue;
    if (!input.rewardDomainIsTrue && !line.matchesRewardDomain) continue;
    if (cheapest === null || cheapest.priceUnit > line.priceUnit) cheapest = line;
  }
  return cheapest === null ? null : [...cheapest.pricedLineIds];
}

export interface SpecificLineCandidate {
  readonly id: bigint;
  readonly rewardId: bigint | null;
  readonly comboItemId: bigint | null;
  /** line.product_id.filtered_domain(reward domain); ignored when the domain is true. */
  readonly matchesRewardDomain: boolean;
  /** line._get_lines_with_price() ids. */
  readonly pricedLineIds: readonly bigint[];
}

/**
 * _get_specific_discountable_lines (sale_order.py:540-554): the price-bearing
 * lines without reward or combo item that match the reward domain.
 */
export function selectSpecificDiscountableLineIds(input: {
  readonly lines: readonly SpecificLineCandidate[];
  readonly rewardDomainIsTrue: boolean;
}): bigint[] {
  const lineIds = new Set<bigint>();
  for (const line of input.lines) {
    if (line.rewardId !== null || line.comboItemId !== null) continue;
    if (!input.rewardDomainIsTrue && !line.matchesRewardDomain) continue;
    for (const pricedLineId of line.pricedLineIds) lineIds.add(pricedLineId);
  }
  return [...lineIds];
}
