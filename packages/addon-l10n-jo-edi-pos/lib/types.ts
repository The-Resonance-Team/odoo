// Shared plain-value types of the Jordan POS localization port.
// Source: odoo-old/addons/l10n_jo_edi_pos (Odoo 20 @ 67611077d3ee). Odoo stores
// these values on recordsets; here they are plain objects so the decisions run
// without a database.

import type { JoTaxGroupingKey } from '@odoo/addon-l10n-jo-edi';

/** l10n_jo_edi_pos_state selection (pos_order.py:17-22). */
export type JoPosState = 'to_send' | 'sent' | 'demo';

/** What _l10n_jo_edi_pos_get_payment_type returns (pos_order.py:52-58). */
export type JoPosPaymentType = 'cash' | 'receivable';

/** The line fields the POS field checks read (pos_order.py:99-116). */
export interface JoPosLineRef {
  readonly priceUnit: number;
  readonly quantity: number;
  /** len(line.tax_ids). */
  readonly taxCount: number;
}

/**
 * A partner as the POS UBL nodes read it (pos_edi_ubl_21_jo.py:218-249).
 * vat and name are the commercial partner's values; countryCode, zip and
 * stateCode belong to the order/partner record itself.
 */
export interface JoPosPartnerRef {
  readonly vat: string | null;
  readonly countryCode: string | null;
  readonly name: string;
  readonly zip: string | null;
  readonly stateCode: string | null;
}

/** The reversed order values of a refund header (pos_edi_ubl_21_jo.py:179-187). */
export interface JoPosRefundedOrder {
  readonly name: string | null;
  readonly uuid: string | null;
  readonly amountTotal: number;
}

/** One aggregated tax group of the document or of a line (pos_edi_ubl_21_jo.py:330-380). */
export interface JoPosTaxEntry {
  readonly groupingKey: JoTaxGroupingKey | null;
  readonly rawTaxAmountCurrency: number;
  readonly rawTotalExcludedCurrency: number;
}
