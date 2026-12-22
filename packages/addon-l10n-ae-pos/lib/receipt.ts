/**
 * Point of sale receipt decisions of l10n_ae_pos.
 *
 * Source: odoo-old/addons/l10n_ae_pos (Odoo 20 @ 67611077d3ee):
 * receipt/pos_order_receipt.py, receipt/pos_order_receipt.xml and
 * static/src/overrides/utils/printer/generate_printer_data.js.
 */
import { isAeCompany } from './company';

/** The condition key l10n_ae_pos adds to a receipt's `conditions` dict. */
export interface AeReceiptCondition {
  /** `conditions.code_ae`: the receipt's company is in the UAE. */
  readonly code_ae: boolean;
}

/**
 * `PosOrderReceipt.order_receipt_generate_data`
 * (receipt/pos_order_receipt.py:9-12) and
 * `GeneratePrinterData.generateReceiptData`
 * (generate_printer_data.js:8-11) both add the same condition:
 * `code_ae = company.country_id.code == 'AE'` (Python line 11) /
 * `data.conditions.code_ae = this.order.isAECompany()` (JS line 10).
 *
 * `countryCode` is `company.country_id.code`. Odoo assigns into the existing
 * dict, so every other condition is kept and an existing `code_ae` is
 * overwritten; this returns a copy with that same value instead of mutating
 * the caller's object.
 */
export function withAeReceiptCondition<T extends Record<string, unknown>>(
  conditions: T,
  countryCode: string | null | undefined,
): T & AeReceiptCondition {
  return { ...conditions, code_ae: isAeCompany(countryCode) };
}

/** Partner values the AE receipt header reads. */
export interface AeReceiptPartner {
  /** `res.partner.is_company`, read as `partner['is_company']` in QWeb. */
  readonly isCompany: boolean;
}

/** The header title flags after the AE template override. */
export interface AeReceiptHeaderFlags {
  /** `show_title`: the full "Tax Invoice" title is shown. */
  readonly showTitle: boolean;
  /** `show_simplified_title`: the B2C "Simplified Tax Invoice" title. */
  readonly showSimplifiedTitle: boolean;
}

/**
 * Header title flags of the AE receipt template override
 * (receipt/pos_order_receipt.xml:4-13), applied on top of l10n_gcc_pos.
 *
 * l10n_gcc_pos initializes both flags to false
 * (l10n_gcc_pos/receipt/pos_order_receipt.xml:18-19); the AE override then
 * re-sets them only when `conditions.get('code_ae')` is truthy:
 *
 * - `show_title = order['state'] != 'draft'` (lines 5-7), so a draft (pro
 *   forma) order hides the title and every other state shows it.
 * - `show_simplified_title = not partner or not partner['is_company']`
 *   (lines 8-12), so B2C (including no partner at all) is simplified and a
 *   company partner is not.
 *
 * Without `codeAe` both flags stay false. The flags only decide visibility:
 * l10n_gcc_pos renders the title strings (and hides them again on a basic
 * receipt), which is outside this addon.
 */
export function aeReceiptHeaderFlags(args: {
  /** `conditions.code_ae`; unset or false means no AE override. */
  readonly codeAe: boolean | null | undefined;
  /** `order.state`; Odoo's states are draft, paid, done and cancel. */
  readonly orderState: string | null | undefined;
  /** `partner` from the receipt data, or false when the order has none. */
  readonly partner: AeReceiptPartner | false | null | undefined;
}): AeReceiptHeaderFlags {
  if (!args.codeAe) {
    return { showTitle: false, showSimplifiedTitle: false };
  }
  return {
    showTitle: args.orderState !== 'draft',
    showSimplifiedTitle: !args.partner || !args.partner.isCompany,
  };
}
