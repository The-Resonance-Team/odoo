// Pure port of the l10n_mx account.move.line extension.
//
// Source: odoo-old/addons/l10n_mx/models/account_move_line.py:8-17
// (_compute_account_id). The field's stored value and the ORM write stay in
// the caller; this module only decides which account the extension forces.
//
// `move_id.country_code` is related to company_id.account_fiscal_country_id.code
// (odoo-old/addons/account/models/account_move.py:338), so the caller passes
// the company's fiscal country code.

import { isMexicoCountryCode } from './mexico';

/** Move types and display types the rule reads (account.move.line selections). */
export const MX_REFUND_MOVE_TYPE = 'out_refund';
export const MX_PRODUCT_DISPLAY_TYPE = 'product';

export interface MxRefundLineAccountInput {
  /** `move_id.country_code`: the company's fiscal country code. */
  readonly moveCountryCode: string | null;
  /** `move_id.move_type`. */
  readonly moveType: string;
  /** `display_type`: `product` for invoice lines, `payment_term` for the receivable. */
  readonly displayType: string;
  /** `company_id.l10n_mx_income_return_discount_account_id`. */
  readonly returnDiscountAccountId: bigint | null;
}

/**
 * The account id `_compute_account_id` overrides on a product line of a
 * Mexican customer credit note, or null to keep the computed account.
 *
 * Source: account_move_line.py:12-17. Odoo tests the Many2one's truthiness, so
 * a null/0 id never overrides.
 */
export function mxRefundProductAccountId(input: MxRefundLineAccountInput): bigint | null {
  if (!isMexicoCountryCode(input.moveCountryCode)) return null;
  if (input.moveType !== MX_REFUND_MOVE_TYPE) return null;
  if (input.displayType !== MX_PRODUCT_DISPLAY_TYPE) return null;
  return input.returnDiscountAccountId ? input.returnDiscountAccountId : null;
}
