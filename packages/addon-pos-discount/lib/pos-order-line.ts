// Pure port of Odoo 20 pos_discount pos.order.line patches
// (`static/src/app/models/pos_order_line.js`). The model instance, its
// config record and base-class methods stay with the caller.

export interface DiscountLineConfig {
  readonly modulePosDiscount: boolean;
  readonly discountProductId?: number | null;
  readonly tipProductId?: number | null;
}

export interface DiscountOrderLineFacts {
  readonly productId: number;
  readonly config: DiscountLineConfig;
  readonly isServiceFeeLine: boolean;
}

/** `get isDiscountLine`. */
export function isDiscountLine(productId: number, config: DiscountLineConfig): boolean {
  return Boolean(config.modulePosDiscount) && productId === config.discountProductId;
}

/** `isGlobalDiscountApplicable`. */
export function isGlobalDiscountApplicable(line: DiscountOrderLineFacts): boolean {
  const isTipProduct =
    Boolean(line.config.tipProductId) && line.productId === line.config.tipProductId;
  const isDiscountProduct =
    Boolean(line.config.discountProductId) && line.productId === line.config.discountProductId;
  return !(isTipProduct || isDiscountProduct || line.isServiceFeeLine);
}

/** `get isValidForRefund`. */
export function isValidForRefund(baseValid: boolean, discountLine: boolean): boolean {
  return baseValid && !discountLine;
}

export interface ServiceFeeApplicabilityInput {
  readonly baseApplicable: boolean;
  readonly isDiscountLine: boolean;
  readonly serviceFeeType?: string | null;
  readonly serviceFeeBasedOn?: string | null;
}

/** `isServiceFeeApplicable`: a discount joins a percent fee only after the discount. */
export function isServiceFeeApplicable(input: ServiceFeeApplicabilityInput): boolean {
  if (!input.isDiscountLine) return input.baseApplicable;
  return (
    input.baseApplicable &&
    input.serviceFeeType === 'percent' &&
    input.serviceFeeBasedOn === 'post_discount'
  );
}
