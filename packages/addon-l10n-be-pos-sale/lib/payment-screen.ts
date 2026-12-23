/**
 * Pure port of the `l10n_be_pos_sale` `PaymentScreen` patch.
 *
 * Source: odoo-old/addons/l10n_be_pos_sale/static/src/js/PaymentScreen.js:7-43
 * (Odoo 20). The OWL component, the dialog service and
 * `super.toggleIsToInvoice` are replaced by plain values and returned plans.
 */
import { isBelgianCountryCode } from './intracom';

/** `_t("This order needs to be invoiced")` (PaymentScreen.js:19). */
export const BE_INVOICE_REQUIRED_TITLE = 'This order needs to be invoiced';

/** The `_t` body of the alert (PaymentScreen.js:20-22). */
export const BE_INVOICE_REQUIRED_BODY =
  'If you do not invoice imported orders containing intra-community taxes you will encounter issues in your accounting. Especially in the EC Sales List report';

/** `account.tax`, reduced to the `id` the membership check reads. */
export interface PosTaxRef {
  readonly id: number;
}

/** A POS order line, reduced to the fields the check reads (PaymentScreen.js:29-33). */
export interface PosOrderLine {
  /** `sale_order_origin_id`; any truthy value means the line comes from a sale order. */
  readonly saleOrderOriginId?: unknown;
  /** `tax_ids`; null or undefined when the line has no tax. */
  readonly taxIds?: readonly PosTaxRef[] | null;
}

/** The values `checkIsToInvoice` reads from the payment screen. */
export interface BeInvoiceCheckInput {
  /** `this.pos.company.country_id.code`; null or undefined when the company has no country. */
  readonly companyCountryCode?: string | null;
  /** `this.currentOrder.getOrderlines()`. */
  readonly orderLines: readonly PosOrderLine[];
  /** `this.pos.config._intracom_tax_ids`; null or undefined when pos_config.py:13 did not set it. */
  readonly intracomTaxIds?: readonly number[] | null;
}

/** `orderLines.some((line) => line.sale_order_origin_id)` (PaymentScreen.js:30). */
function hasOriginOrder(orderLines: readonly PosOrderLine[]): boolean {
  return orderLines.some((line) => Boolean(line.saleOrderOriginId));
}

/**
 * `orderLines.some((line) => line.tax_ids?.some((tax) =>
 * this.pos.config._intracom_tax_ids?.includes(tax.id)))` (PaymentScreen.js:31-33).
 * A missing `tax_ids` or a missing `_intracom_tax_ids` makes the expression
 * falsy, exactly like the optional chains.
 */
function hasIntracomTaxes(
  orderLines: readonly PosOrderLine[],
  intracomTaxIds: readonly number[] | null | undefined,
): boolean {
  return orderLines.some((line) => line.taxIds?.some((tax) => intracomTaxIds?.includes(tax.id)));
}

/**
 * `PaymentScreen.checkIsToInvoice` (PaymentScreen.js:28-42): true only when
 * the POS company is Belgian, at least one line comes from a sale order and at
 * least one line carries a tax listed in `_intracom_tax_ids`.
 *
 * The origin order and the intracom tax may be on different lines, because
 * Odoo runs two independent `some` passes. Odoo returns true or undefined;
 * the port returns a boolean, and callers use it only as a condition.
 */
export function checkIsToInvoice(input: BeInvoiceCheckInput): boolean {
  return (
    isBelgianCountryCode(input.companyCountryCode) &&
    hasOriginOrder(input.orderLines) &&
    hasIntracomTaxes(input.orderLines, input.intracomTaxIds)
  );
}

/** What `toggleIsToInvoice` does next. */
export type ToggleIsToInvoicePlan =
  | {
      readonly action: 'showAlert';
      readonly title: string;
      readonly body: string;
    }
  | { readonly action: 'toggle' };

/**
 * `PaymentScreen.toggleIsToInvoice` (PaymentScreen.js:16-27): when
 * `checkIsToInvoice` is true the alert dialog is shown, otherwise
 * `super.toggleIsToInvoice` runs.
 *
 * The `_t` translations are not ported: the plan carries the English source
 * strings.
 */
export function toggleIsToInvoicePlan(input: BeInvoiceCheckInput): ToggleIsToInvoicePlan {
  if (!checkIsToInvoice(input)) return { action: 'toggle' };
  return {
    action: 'showAlert',
    title: BE_INVOICE_REQUIRED_TITLE,
    body: BE_INVOICE_REQUIRED_BODY,
  };
}

/** What the `onMounted` hook of `setup` does (PaymentScreen.js:10-14). */
export interface PaymentScreenMountedPlan {
  /** True when `this.currentOrder.setToInvoice(true)` runs. */
  readonly setToInvoice: boolean;
}

/**
 * `PaymentScreen.setup`'s mounted hook (PaymentScreen.js:8-15): the current
 * order is marked to invoice when `checkIsToInvoice` is true, and nothing
 * happens otherwise.
 */
export function paymentScreenMountedPlan(input: BeInvoiceCheckInput): PaymentScreenMountedPlan {
  return { setToInvoice: checkIsToInvoice(input) };
}
