// Plain-data inputs and outputs of the ported l10n_in_boe behavior. Private:
// the public seam is ../index.ts (packages/README.md).
//
// Odoo record fields become ids and scalars here, and Odoo's False becomes
// null (or an empty array for an empty recordset list). The field names are
// the Odoo names, camelCased, with the Odoo name in each doc comment.
import type { GroupTaxInput, RoundingMethodInput, TaxInput } from '@odoo/pkg-tax';

/**
 * One account.move as l10n_in_boe reads it: the move fields, plus the company
 * currency through the company.
 */
export interface BoeMove {
  readonly id: number;
  /** `company_id` */
  readonly companyId: number;
  /** `company_id.currency_id` */
  readonly companyCurrencyId: number;
  /** `commercial_partner_id` */
  readonly commercialPartnerId: number;
  /** `currency_id` */
  readonly currencyId: number;
  /** `move_type` */
  readonly moveType: string;
  /** `state` */
  readonly state: string;
  /** `l10n_in_gst_treatment` */
  readonly gstTreatment: string | null;
  /** `l10n_in_shipping_bill_number` */
  readonly shippingBillNumber: string | null;
  /** `l10n_in_shipping_bill_date` */
  readonly shippingBillDate: string | null;
  /** `l10n_in_shipping_port_code_id` */
  readonly shippingPortCodeId: number | null;
}

/** The wizard Many2one defaults `_compute_move_defaults` assigns. */
export interface BoeMoveDefaults {
  readonly companyCurrencyId: number | null;
  readonly currencyId: number | null;
  readonly sourcePartnerId: number | null;
}

export interface BoeWizardActionContext {
  readonly default_move_ids: readonly number[];
  readonly default_l10n_in_shipping_bill_number: string | null;
  readonly default_l10n_in_shipping_bill_date: string | null;
  readonly default_l10n_in_shipping_port_code_id: number | null;
}

/** The window action `action_l10n_in_open_boe_wizard` returns. */
export interface BoeWizardAction {
  readonly type: 'ir.actions.act_window';
  readonly name: string;
  readonly resModel: 'l10n_in.boe.wizard';
  readonly viewMode: 'form';
  readonly target: 'new';
  readonly context: BoeWizardActionContext;
}

/** One `account.move.line` of the selected vendor bills. */
export interface BoeInvoiceLine {
  readonly id: number;
  /** `quantity` */
  readonly quantity: number;
  /** `price_subtotal` */
  readonly priceSubtotal: number;
  /** `purchase_line_id` */
  readonly purchaseLineId: number | null;
  /** `purchase_line_id.order_id` */
  readonly purchaseOrderId: number | null;
}

/** One `stock.move` of the selected transfers, with its purchase line. */
export interface BoeStockMove {
  readonly id: number;
  /** `_origin.id`: the record a transient move was created from, else null */
  readonly originId: number | null;
  /** `product_id` */
  readonly productId: number;
  /** `quantity` */
  readonly quantity: number;
  /** `purchase_line_id` */
  readonly purchaseLineId: number | null;
  /** `purchase_line_id.price_unit` (0 when there is no purchase line) */
  readonly purchaseUnitPrice: number;
  /** `purchase_line_id.invoice_lines` ids */
  readonly purchaseInvoiceLineIds: readonly number[];
}

/** One existing `l10n_in.boe.wizard.line` value preserved across a recompute. */
export interface BoeWizardLineData {
  /** `stock_move_id` */
  readonly stockMoveId: number | null;
  /** `custom_duty` */
  readonly customDuty: number;
  /** `tax_ids` */
  readonly taxIds: readonly number[];
}

/** The input of `_compute_line_ids`. */
export interface BoeLineValuesInput {
  /** `move_ids.invoice_line_ids` */
  readonly invoiceLines: readonly BoeInvoiceLine[];
  /** the current `line_ids` (preserved user entries) */
  readonly existingLines: readonly BoeWizardLineData[];
  /** `picking_ids.move_ids` */
  readonly pickingMoves: readonly BoeStockMove[];
  /** `invoice_currency_rate` */
  readonly rate: number;
}

/**
 * One computed `l10n_in.boe.wizard.line` value. Odoo writes these as
 * `Command.create` after `Command.clear` and sets `tax_ids` with
 * `Command.set`.
 */
export interface BoeLineValues {
  /** `stock_move_id` */
  readonly stockMoveId: number;
  /** `product_id` */
  readonly productId: number;
  /** `assessable_value` */
  readonly assessableValue: number;
  /** `custom_duty` */
  readonly customDuty: number;
  /** `tax_ids` */
  readonly taxIds: readonly number[];
}

export interface BoeWizardTotals {
  readonly totalCustomDuty: number;
  readonly totalTax: number;
  readonly totalAmount: number;
}

/** One `stock.picking` candidate of the Transfers field. */
export interface BoePicking {
  readonly id: number;
  /** `purchase_id` */
  readonly purchaseOrderId: number | null;
  /** `state` */
  readonly state: string;
  /** `picking_type_id.code` */
  readonly pickingTypeCode: string | null;
}

/** The input of the line `_compute_amounts`. */
export interface BoeLineAmountInput {
  readonly assessableValue: number;
  readonly customDuty: number;
  /** `tax_ids` */
  readonly taxIds: readonly number[];
  /** The tax records behind `tax_ids`, for pkg-tax. */
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** The company's `tax_calculation_rounding_method`. */
  readonly roundingMethod: RoundingMethodInput;
  /** The company currency rounding; pkg-tax defaults to 0.01. */
  readonly precisionRounding?: number;
}

export interface BoeLineAmounts {
  readonly taxableAmount: number;
  readonly taxAmount: number;
}

/** One `line_ids` value read by `action_on_submit_boe`. */
export interface BoeLineForSubmit {
  readonly assessableValue: number;
  readonly customDuty: number;
  readonly taxIds: readonly number[];
}

/** One key of Odoo's `tax_groups` dict: a tax recordset and its amount. */
export interface BoeTaxGroup {
  readonly taxIds: readonly number[];
  readonly amount: number;
}

export interface BoeTaxGroups {
  readonly groups: readonly BoeTaxGroup[];
  readonly totalAssessable: number;
}

/** One `account.move.line` the BOE bill is created with. */
export interface BoeInvoiceLineValues {
  readonly productId: number;
  readonly quantity: number;
  readonly accountId: number;
  readonly priceUnit: number;
  readonly taxIds: readonly number[];
  readonly isLandedCostsLine: true;
  readonly name?: string;
}

/** The custom-duty product fields the submit values read. */
export interface BoeDutyProductInfo {
  readonly productId: number;
  readonly productName: string;
  readonly accountId: number;
}

export interface BoeShippingBillValues {
  readonly l10nInShippingBillNumber: string | null;
  readonly l10nInShippingBillDate: string | null;
  readonly l10nInShippingPortCodeId: number | null;
}

/** The `account.move` values of the BOE vendor bill. */
export interface BoeBillValues extends BoeShippingBillValues {
  readonly moveType: 'in_invoice';
  readonly invoiceDate: string;
  readonly date: string;
  readonly ref: string | null;
  readonly invoiceLineIds: readonly BoeInvoiceLineValues[];
}

export interface BoeLandedCostLineValues {
  readonly productId: number;
  readonly name: string;
  readonly accountId: number;
  readonly splitMethod: string;
  readonly priceUnit: number;
}

/** The `stock.landed.cost` values of the BOE. */
export interface BoeLandedCostValues {
  readonly vendorBillId: number;
  readonly pickingIds: readonly number[];
  readonly costLines: readonly BoeLandedCostLineValues[];
}

/** One `stock.valuation.adjustment.lines` value. */
export interface BoeValuationAdjustmentLineValues {
  readonly costId: number;
  readonly costLineId: number;
  readonly moveId: number;
  readonly productId: number;
  readonly quantity: number;
  readonly formerCost: number;
  readonly additionalLandedCost: number;
}

/** One BOE line as `valuation_adjustment_lines` reads it. */
export interface BoeValuationLineSource {
  readonly stockMoveId: number | null;
  /** `stock_move_id.quantity` */
  readonly stockMoveQuantity: number;
  readonly productId: number;
  readonly assessableValue: number;
  readonly customDuty: number;
}
