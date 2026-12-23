// _program_check_compute_points (sale_order.py:1447-1631): the points and the
// error of each program on an order. The caller resolves the product domains
// against the order, converts UoMs and quantities, and translates; the
// program, rule and line values come in as plain data.

import { floatRound } from '@odoo/pkg-currency/float-round';

export interface ProgramRuleInput {
  readonly id: bigint;
  readonly mode: 'auto' | 'with_code';
  readonly programType: string;
  /** loyalty.program._get_valid_products(products) for this rule. */
  readonly productIds: readonly bigint[];
  /** rule._get_valid_product_domain().is_true() */
  readonly productDomainIsTrue: boolean;
  /** rule._compute_amount(order currency). */
  readonly amountInOrderCurrency: number;
  readonly minimumAmount: number;
  readonly minimumAmountTaxMode: 'incl' | 'excl';
  readonly minimumQty: number;
  readonly rewardPointAmount: number;
  readonly rewardPointMode: 'order' | 'money' | 'unit';
  readonly rewardPointSplit: boolean;
}

export interface ProgramInput {
  readonly id: bigint;
  readonly appliesOn: 'current' | 'future' | 'both';
  readonly programType: string;
  readonly isNominative: boolean;
  readonly trigger: 'auto' | 'with_code';
  readonly currencyName: string;
  readonly hasTriggerProducts: boolean;
  readonly ruleIds: readonly ProgramRuleInput[];
}

export interface ProgramOrderLineInput {
  readonly id: bigint;
  readonly productId: bigint | null;
  /** product_uom_qty in the product's UoM (product lines only). */
  readonly productQty: number;
  readonly productUomQty: number;
  readonly priceSubtotal: number;
  readonly priceTax: number;
  /** Sum of _get_lines_with_price().mapped(price_type). */
  readonly priceTotal: number;
  /** line._is_product_line(). */
  readonly isProductLine: boolean;
  readonly isRewardLine: boolean;
  readonly rewardType: string | null;
  readonly rewardProgramId: bigint | null;
  readonly rewardProgramType: string | null;
  readonly rewardProgramTrigger: 'auto' | 'with_code' | null;
  readonly comboItemId: bigint | null;
}

export interface ProgramPointsInput {
  readonly programs: readonly ProgramInput[];
  readonly orderLines: readonly ProgramOrderLineInput[];
  readonly codeEnabledRuleIds: readonly bigint[];
  readonly partnerIsPublic: boolean;
  readonly allowNominativePrograms: boolean;
  /** order.order_line - _get_no_effect_on_threshold_lines(). */
  readonly noEffectLineIds: readonly bigint[];
}

export interface ProgramPointsResult {
  readonly programId: bigint;
  readonly error?: string;
  /** [points, ...rule_points] */
  readonly points?: readonly number[];
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function roundPointsDown(value: number): number {
  return floatRound(value, { precisionDigits: 2, roundingMethod: 'DOWN' });
}

/**
 * computeProgramPoints: per program, the rule matching (code, minimum amount
 * incl/excl, minimum quantity), the points per reward point mode, the split
 * of future-order points, and the first error of a non-nominative program (or
 * a public partner on a nominative one).
 */
export function computeProgramPoints(input: ProgramPointsInput): ProgramPointsResult[] {
  const notRewarded = input.orderLines.filter(
    (line) => line.isProductLine && !line.isRewardLine && line.comboItemId === null,
  );
  const productlessLines = notRewarded.filter((line) => line.productId === null);
  const productlessIds = new Set(productlessLines.map((line) => line.id));
  const notRewardedProductIds = new Set(
    notRewarded
      .map((line) => line.productId)
      .filter((productId): productId is bigint => productId !== null),
  );
  const productQties = new Map<bigint, number>();
  for (const line of notRewarded) {
    if (line.productId === null) continue;
    productQties.set(line.productId, (productQties.get(line.productId) ?? 0) + line.productQty);
  }
  const productsForRule = (rule: ProgramRuleInput, universe: ReadonlySet<bigint>) => {
    if (!rule.productDomainIsTrue) return new Set(rule.productIds);
    if (rule.programType === 'gift_card') return new Set<bigint>();
    return universe;
  };
  const productlessForRule = (rule: ProgramRuleInput) =>
    rule.productDomainIsTrue && rule.programType !== 'gift_card'
      ? productlessIds
      : new Set<bigint>();

  const noEffect = new Set(input.noEffectLineIds);
  const linesPerRule = new Map<bigint, ProgramOrderLineInput[]>();
  for (const line of input.orderLines) {
    if (noEffect.has(line.id)) continue;
    const isDiscount = line.rewardType === 'discount';
    if ((isDiscount && line.rewardProgramTrigger === 'auto') || line.comboItemId !== null) {
      continue;
    }
    for (const program of input.programs) {
      if (isDiscount && line.rewardProgramId === program.id) continue;
      for (const rule of program.ruleIds) {
        const ruleProducts = productsForRule(rule, notRewardedProductIds);
        const ruleProductless = productlessForRule(rule);
        const matchesProduct = line.productId !== null && ruleProducts.has(line.productId);
        if (matchesProduct || ruleProductless.has(line.id)) {
          const lines = linesPerRule.get(rule.id) ?? [];
          lines.push(line);
          linesPerRule.set(rule.id, lines);
        }
      }
    }
  }

  const results: ProgramPointsResult[] = [];
  for (const program of input.programs) {
    // True for a misconfigured current coupon program with no rules.
    let codeMatched = program.ruleIds.length === 0 && program.appliesOn === 'current';
    let minimumAmountMatched = codeMatched;
    let productQtyMatched = codeMatched;
    let points = 0;
    const rulePoints: number[] = [];
    for (const rule of program.ruleIds) {
      // Prevent bottomless ewallet spending.
      if (program.programType === 'ewallet' && !program.hasTriggerProducts) break;
      if (rule.mode === 'with_code' && !input.codeEnabledRuleIds.includes(rule.id)) continue;
      codeMatched = true;
      const ruleLines = linesPerRule.get(rule.id) ?? [];
      const untaxedAmount = sum(ruleLines.map((line) => line.priceSubtotal));
      const taxAmount = sum(ruleLines.map((line) => line.priceTax));
      const reachedAmount =
        rule.minimumAmountTaxMode === 'incl' ? untaxedAmount + taxAmount : untaxedAmount;
      if (rule.amountInOrderCurrency > reachedAmount) continue;
      minimumAmountMatched = true;
      const ruleProducts = productsForRule(rule, notRewardedProductIds);
      const ruleProductless = productlessForRule(rule);
      if (ruleProducts.size === 0 && ruleProductless.size === 0) continue;
      let orderedRuleProductsQty = 0;
      for (const productId of ruleProducts) {
        orderedRuleProductsQty += productQties.get(productId) ?? 0;
      }
      for (const line of productlessLines) {
        if (ruleProductless.has(line.id)) orderedRuleProductsQty += line.productUomQty;
      }
      if (orderedRuleProductsQty < rule.minimumQty) continue;
      productQtyMatched = true;
      if (!rule.rewardPointAmount) continue;
      if (
        program.appliesOn === 'future' &&
        rule.rewardPointSplit &&
        rule.rewardPointMode !== 'order'
      ) {
        if (rule.rewardPointMode === 'unit') {
          for (let index = 0; index < Math.trunc(orderedRuleProductsQty); index += 1) {
            rulePoints.push(rule.rewardPointAmount);
          }
        } else if (rule.rewardPointMode === 'money') {
          for (const line of input.orderLines) {
            const matchesRule =
              (line.productId !== null && ruleProducts.has(line.productId)) ||
              ruleProductless.has(line.id);
            if (line.isRewardLine || line.comboItemId !== null || !matchesRule) continue;
            if (line.productUomQty <= 0) continue;
            const pointsPerUnit = roundPointsDown(
              (rule.rewardPointAmount * line.priceTotal) / line.productUomQty,
            );
            if (!pointsPerUnit) continue;
            for (let index = 0; index < Math.trunc(line.productUomQty); index += 1) {
              rulePoints.push(pointsPerUnit);
            }
          }
        }
      } else if (rule.rewardPointMode === 'order') {
        points += rule.rewardPointAmount;
      } else if (rule.rewardPointMode === 'money') {
        // Points are one per currency unit actually paid, discounts included.
        let amountPaid = 0;
        for (const line of input.orderLines) {
          if (noEffect.has(line.id)) continue;
          if (line.comboItemId !== null) continue;
          if (
            line.rewardProgramType === 'ewallet' ||
            line.rewardProgramType === 'gift_card' ||
            line.rewardProgramType === program.programType
          ) {
            continue;
          }
          const matchesRule =
            (line.productId !== null && ruleProducts.has(line.productId)) ||
            ruleProductless.has(line.id);
          if (matchesRule) amountPaid += line.priceTotal;
        }
        points += roundPointsDown(rule.rewardPointAmount * amountPaid);
      } else if (rule.rewardPointMode === 'unit') {
        points += rule.rewardPointAmount * orderedRuleProductsQty;
      }
    }
    let error: string | undefined;
    if (!program.isNominative) {
      if (!codeMatched) {
        error = 'This program requires a code to be applied.';
      } else if (!minimumAmountMatched) {
        const minimumAmount = Math.min(...program.ruleIds.map((rule) => rule.minimumAmount));
        error =
          'To take advantage of this offer, your order must include at least ' +
          `${minimumAmount} ${program.currencyName} of the eligible products.`;
      } else if (!productQtyMatched) {
        error = "You don't have the required product quantities on your sales order.";
      }
    } else if (input.partnerIsPublic && !input.allowNominativePrograms) {
      error = 'This program is not available for public users.';
    }
    if (error === undefined) {
      results.push({ programId: program.id, points: [points, ...rulePoints] });
    } else {
      results.push({ programId: program.id, error });
    }
  }
  return results;
}
