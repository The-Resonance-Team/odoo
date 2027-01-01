/** Normalized facts; callers resolve product tracking, addon hooks and access checks. */
export interface SaleLineQtyDeliveredMethodInput {
  readonly isExpense: boolean;
  readonly hasProduct: boolean;
  readonly productType: string | false;
  readonly serviceType: string | false;
  readonly consuDeliveryMethod: string | false;
  readonly reinvoicePolicy: string | false;
}

/** Odoo sale_order_line.py:1111-1138; no stored-field recomputation or addon lookup. */
export function computeSaleLineQtyDeliveredMethod(
  input: SaleLineQtyDeliveredMethodInput,
): string | false {
  let method: string | false = 'manual';
  if (input.isExpense) {
    method = 'analytic';
  } else if (input.productType === 'service') {
    method = input.serviceType;
  } else if (input.productType === 'consu') {
    method = input.consuDeliveryMethod;
  }
  if (method === 'manual' && input.hasProduct && input.reinvoicePolicy !== 'no') {
    method = 'analytic';
  }
  return method;
}
