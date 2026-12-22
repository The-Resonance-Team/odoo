// The 9-decimal precision of the Jordan e-invoice.
// Source: odoo-old/addons/l10n_jo_edi/models/account_edi_xml_ubl_21_jo.py
// (Odoo 20 @ 67611077d3ee) JO_MAX_DP :9 and HashableNamespace :12-17, :36-41.
//
// JoFotara has no tolerance, so every amount is computed with 9 decimals even
// though the JOD only stores 3. Odoo cannot use a res.currency record for this
// because res.currency.rounding stops at 6 decimal places.

import { floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

import type { JoCurrency } from './types';

/** JO_MAX_DP (account_edi_xml_ubl_21_jo.py:9). */
export const JO_MAX_DP = 9;

/**
 * The HashableNamespace currency of _add_invoice_config_vals
 * (account_edi_xml_ubl_21_jo.py:36-41): name 'JO', 9 decimals, round and
 * is_zero at 9 digits.
 */
export const JO_CURRENCY: JoCurrency = {
  name: 'JO',
  rounding: 10 ** -JO_MAX_DP,
  decimalPlaces: JO_MAX_DP,
  round: (amount: number) => floatRound(amount, { precisionDigits: JO_MAX_DP }),
  isZero: (amount: number) => floatIsZero(amount, { precisionDigits: JO_MAX_DP }),
};
