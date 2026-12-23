import { isProductLine } from './sale-order-line';
import type { ProductLineState } from './sale-order-line';

/**
 * Sale bridging of the discount-privilege wizard.
 *
 * Source: l10n_ph_sale/wizard/l10n_ph_discount_privilege_wizard.py:8-73. The
 * generic wizard flow stays in addon-l10n-ph-invoice; only the sale
 * extensions are ported here.
 */

/**
 * `_get_document_fields` (:13-15): the inherited document fields plus
 * `order_id`, so a sale order is one of the mutually exclusive documents.
 */
export function documentFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'order_id'];
}

/** Odoo `Command.create(values)` for wizard lines: the `(0, 0, values)` tuple. */
export type WizardLineCreateCommand = readonly [0, 0, { readonly sale_order_line_id: number }];

export interface WizardLineForOrder extends ProductLineState {
  readonly id: number;
}

export interface AutopopulateWizardInput {
  /** `"line_ids" in vals`. */
  readonly hasLineIds: boolean;
  /** `vals.get("order_id")`. */
  readonly orderId: number | null | false;
  /** `order.order_line`, in order. */
  readonly orderLines: readonly WizardLineForOrder[];
}

/**
 * `create` autopopulation (:17-34): when the caller did not pass line_ids and
 * a sale order is set, every product line of the order becomes a wizard line
 * (`Command.create({"sale_order_line_id": line.id})`). Sections, notes,
 * delivery, down-payment and global-discount lines are excluded by
 * `isProductLine`. Returns null when Odoo leaves line_ids alone.
 */
export function autopopulateWizardLineIds(
  input: AutopopulateWizardInput,
): readonly WizardLineCreateCommand[] | null {
  if (input.hasLineIds || !input.orderId) return null;
  return input.orderLines
    .filter((line) => isProductLine(line))
    .map((line): WizardLineCreateCommand => [0, 0, { sale_order_line_id: line.id }]);
}

export interface CanModifyInput {
  /** The message the inherited `_check_can_modify` would raise, or null. */
  readonly baseError: string | null;
  readonly hasOrder: boolean;
  /** `order_id.state`. */
  readonly orderState: string;
}

/**
 * `_check_can_modify` (:36-43): the inherited check runs first, then a sale
 * document must still be a draft or sent quotation. Odoo raises UserError;
 * the port returns the message for the caller to raise.
 */
export function checkCanModify(input: CanModifyInput): string | null {
  if (input.baseError) return input.baseError;
  if (input.hasOrder && input.orderState !== 'draft' && input.orderState !== 'sent') {
    return 'Discount privileges can only be modified on draft and sent quotations.';
  }
  return null;
}

/** One wizard line as the available-filter extension reads it. */
export interface AvailableFilterLine {
  readonly saleOrderLineProductId: number | null | false;
  readonly saleOrderLineCategoryId: number | null | false;
}

export interface AvailableFilters {
  readonly productIds: readonly number[];
  readonly categoryIds: readonly number[];
}

/**
 * `_compute_available_filters` (:45-56): the inherited computation (invoice
 * lines) is extended with the products and product categories of the sale
 * order lines. `+=` on a Many2many is a union: existing order first, then new
 * records in line order, without duplicates.
 */
export function extendAvailableFilters(
  base: AvailableFilters,
  lines: readonly AvailableFilterLine[],
): AvailableFilters {
  const productIds = [...base.productIds];
  const categoryIds = [...base.categoryIds];
  for (const line of lines) {
    const productId = line.saleOrderLineProductId;
    if (productId && !productIds.includes(productId)) productIds.push(productId);
    const categoryId = line.saleOrderLineCategoryId;
    if (categoryId && !categoryIds.includes(categoryId)) categoryIds.push(categoryId);
  }
  return { productIds, categoryIds };
}

export interface WizardLineSourceInput {
  readonly invoiceLineId: number | null | false;
  readonly saleOrderLineId: number | null | false;
}

/** The source record `_get_line_source` picks, with its model. */
export type WizardLineSource =
  | { readonly model: 'account.move.line'; readonly id: number }
  | { readonly model: 'sale.order.line'; readonly id: number };

/**
 * `_get_line_source` (:71-73): the invoice line when set, else the sale order
 * line. The inherited `_compute_category_id` reads `source.product_id.categ_id`
 * through it, which is why the sale override only has to extend the source.
 */
export function lineSource(input: WizardLineSourceInput): WizardLineSource | null {
  if (input.invoiceLineId) return { model: 'account.move.line', id: input.invoiceLineId };
  if (input.saleOrderLineId) return { model: 'sale.order.line', id: input.saleOrderLineId };
  return null;
}
