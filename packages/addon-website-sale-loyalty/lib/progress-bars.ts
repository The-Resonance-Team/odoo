/**
 * The promotion progress bars of the cart: how close an automatic promotion
 * is to its minimum amount, for the programs whose product and quantity
 * conditions already match.
 */

export interface ProgressBarOrderLine {
  id: number;
  productId: number | null;
  productUomQty: number;
  priceSubtotal: number;
  priceTax: number;
  rewardType: string | null;
  rewardProgramId: number | null;
  comboItemId: number | null;
}

export interface ProgressBarRule {
  id: number;
  /** `rule._compute_amount(order.currency_id)`, already converted. */
  minimumAmount: number;
  minimumQty: number;
  minimumAmountTaxMode: 'incl' | 'excl';
}

export interface ProgressBarProgram {
  id: number;
  name: string;
  limitUsage: boolean;
  totalOrderCount: number;
  maxUsage: number;
  rewardDescriptions: readonly string[];
  rules: readonly ProgressBarRule[];
}

export interface PromotionProgressBar {
  programId: number;
  rewardName: string;
  minimumAmount: number;
  progress: number;
}

export interface PromotionProgressInput {
  hasWebsite: boolean;
  /** Programs matching the order's program domain. */
  programs: readonly ProgressBarProgram[];
  appliedProgramIds: readonly number[];
  orderLines: readonly ProgressBarOrderLine[];
  /** `_get_not_rewarded_order_lines()`: product lines without reward or combo item. */
  notRewardedLines: readonly ProgressBarOrderLine[];
  /** Ids of `_get_no_effect_on_threshold_lines()`. */
  noEffectLineIds: readonly number[];
  /**
   * Description of the reward claimed for an applied program, from the order
   * lines; `null` when there is none.
   */
  claimedRewardDescription: (programId: number) => string | null;
  /**
   * `programs._get_valid_products(products)`: rule id -> ids of the given
   * products the rule accepts.
   */
  validProductIds: (
    programIds: readonly number[],
    productIds: readonly number[],
  ) => ReadonlyMap<number, readonly number[]>;
  /** `line.product_uom_id._compute_quantity(line.product_uom_qty, product.uom_id)`. */
  baseQuantity: (line: ProgressBarOrderLine) => number;
  /** `line._get_lines_with_price()`. */
  linesWithPrice: (line: ProgressBarOrderLine) => readonly ProgressBarOrderLine[];
  /** `program.trigger` of a reward's program. */
  programTrigger: (programId: number) => string | null;
}

function sortByMinimumAmount(rules: readonly ProgressBarRule[]): ProgressBarRule[] {
  return [...rules].sort((left, right) => left.minimumAmount - right.minimumAmount);
}

function uniqueIds(ids: readonly (number | null)[]): number[] {
  const result: number[] = [];
  for (const id of ids) {
    if (id !== null && !result.includes(id)) {
      result.push(id);
    }
  }
  return result;
}

function addLines(
  linesPerRule: Map<number, ProgressBarOrderLine[]>,
  ruleId: number,
  lines: readonly ProgressBarOrderLine[],
): void {
  const current = linesPerRule.get(ruleId) ?? [];
  for (const line of lines) {
    if (!current.some((existing) => existing.id === line.id)) {
      current.push(line);
    }
  }
  linesPerRule.set(ruleId, current);
}

/**
 * Port of `_get_promotion_progress_bars`.
 *
 * Applied programs show a completed bar for their first rule with an amount.
 * Unapplied programs show a bar for the first rule (by minimum amount) whose
 * products and quantities match but whose amount is not reached yet.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:317-451`
 * (`SaleOrder._get_promotion_progress_bars`).
 */
export function getPromotionProgressBars(input: PromotionProgressInput): PromotionProgressBar[] {
  if (!input.hasWebsite) {
    return [];
  }
  const programs = input.programs.filter(
    (program) => !program.limitUsage || program.totalOrderCount < program.maxUsage,
  );
  if (programs.length === 0) {
    return [];
  }

  const appliedIds = new Set(input.appliedProgramIds);
  const appliedPrograms = programs.filter((program) => appliedIds.has(program.id));
  const unappliedPrograms = programs.filter((program) => !appliedIds.has(program.id));
  const progressBars: PromotionProgressBar[] = [];

  for (const program of appliedPrograms) {
    for (const rule of sortByMinimumAmount(program.rules)) {
      if (rule.minimumAmount) {
        progressBars.push({
          programId: program.id,
          rewardName: input.claimedRewardDescription(program.id) || program.name,
          minimumAmount: rule.minimumAmount,
          progress: 100,
        });
        break;
      }
    }
  }
  if (unappliedPrograms.length === 0) {
    return progressBars;
  }

  const productQuantities = new Map<number | null, number>();
  for (const line of input.notRewardedLines) {
    productQuantities.set(
      line.productId,
      (productQuantities.get(line.productId) ?? 0) + input.baseQuantity(line),
    );
  }

  const unappliedIds = unappliedPrograms.map((program) => program.id);
  const productsPerRule = input.validProductIds(
    unappliedIds,
    uniqueIds(input.notRewardedLines.map((line) => line.productId)),
  );
  const soProductsPerRule = input.validProductIds(
    unappliedIds,
    uniqueIds(input.orderLines.map((line) => line.productId)),
  );

  const noEffect = new Set(input.noEffectLineIds);
  const linesPerRule = new Map<number, ProgressBarOrderLine[]>();
  for (const line of input.orderLines.filter((candidate) => !noEffect.has(candidate.id))) {
    const isDiscount = line.rewardType === 'discount';
    const rewardProgramTrigger =
      line.rewardProgramId !== null ? input.programTrigger(line.rewardProgramId) : null;
    if ((isDiscount && rewardProgramTrigger === 'auto') || line.comboItemId !== null) {
      continue;
    }
    for (const program of unappliedPrograms) {
      if (isDiscount && line.rewardProgramId === program.id) {
        continue;
      }
      for (const rule of program.rules) {
        const ruleProducts = soProductsPerRule.get(rule.id) ?? [];
        if (line.productId !== null && ruleProducts.includes(line.productId)) {
          addLines(linesPerRule, rule.id, input.linesWithPrice(line));
        }
      }
    }
  }

  for (const program of unappliedPrograms) {
    let bar: PromotionProgressBar | null = null;
    for (const rule of sortByMinimumAmount(program.rules)) {
      const ruleProducts = productsPerRule.get(rule.id) ?? [];
      if (ruleProducts.length === 0) {
        continue;
      }
      const orderedQuantity = ruleProducts.reduce(
        (total, productId) => total + (productQuantities.get(productId) ?? 0),
        0,
      );
      if (orderedQuantity < rule.minimumQty) {
        continue;
      }
      const ruleAmount = rule.minimumAmount;
      if (!ruleAmount) {
        continue;
      }
      const ruleLines = linesPerRule.get(rule.id) ?? [];
      const untaxed = ruleLines.reduce((total, line) => total + line.priceSubtotal, 0);
      const tax = ruleLines.reduce((total, line) => total + line.priceTax, 0);
      const currentAmount = rule.minimumAmountTaxMode === 'incl' ? untaxed + tax : untaxed;
      if (currentAmount >= ruleAmount) {
        break;
      }
      bar = {
        programId: program.id,
        rewardName:
          program.rewardDescriptions.length === 1 ? program.rewardDescriptions[0] : program.name,
        minimumAmount: ruleAmount,
        progress: (currentAmount / ruleAmount) * 100,
      };
      break;
    }
    if (bar !== null) {
      progressBars.push(bar);
    }
  }
  return progressBars;
}
