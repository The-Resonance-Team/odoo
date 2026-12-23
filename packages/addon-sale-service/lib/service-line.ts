// sale_service sale.order.line: the service classification, its generic domain
// and the is_service compute (odoo-old/addons/sale_service/models/
// sale_order_line.py:16-37).

/** One Odoo domain leaf; the value is opaque (boolean, id list, ...). */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** An Odoo record id, opaque like pkg-tax's OpaqueId (number | string). */
export type RecordId = number | string;

/** sale.order.line states the generic services domain accepts (:29). */
export const SALE_LINE_SERVICE_STATES = ['draft', 'sale', 'sent'] as const;

export interface ServiceLineDomainOptions {
  /** The check_is_expense kwarg; defaults to true like kwargs.get(..., True). */
  readonly checkIsExpense?: boolean;
  /** The check_state kwarg; defaults to true. */
  readonly checkState?: boolean;
}

/**
 * _domain_sale_line_service (:16-30): the generic services domain. Only the
 * is_service leaf cannot be disabled; each other leaf is dropped when its
 * check_<field> kwarg is false.
 */
export function saleLineServiceDomain(options: ServiceLineDomainOptions = {}): DomainLeaf[] {
  const domain: DomainLeaf[] = [['is_service', '=', true]];
  if (options.checkIsExpense ?? true) domain.push(['is_expense', '=', false]);
  if (options.checkState ?? true) domain.push(['state', 'in', [...SALE_LINE_SERVICE_STATES]]);
  return domain;
}

/**
 * _compute_is_service (:32-37): is_service is the product type test against
 * 'service'. The fetch calls and the stored field are the caller's.
 */
export function computeIsService(productType: string | null | undefined): boolean {
  return productType === 'service';
}
