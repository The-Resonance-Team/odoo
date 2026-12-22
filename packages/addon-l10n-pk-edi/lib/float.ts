// Float formatting of the FBR payload.
// Source: odoo-old/odoo/tools/float_utils.py and
// odoo-old/addons/l10n_pk_edi/models/account_move.py at Odoo 20 commit 67611077d3ee.

import { floatRound } from '@odoo/pkg-currency/float-round';
import { floatRepr } from '@odoo/pkg-tax';

/**
 * json_float_round (odoo/tools/float_utils.py:369-397): HALF-UP round to
 * `precisionDigits`, render with Python's `float_repr` and parse the text
 * back to a number. The result is for JSON serialization only, never for
 * further calculation. float_repr is pkg-tax's port, so the rendered digits
 * are Python's exact-binary formatting, not JavaScript's shortest repr.
 */
export function jsonFloatRound(value: number, precisionDigits: number): number {
  return Number(floatRepr(floatRound(value, { precisionDigits }), precisionDigits));
}

/**
 * _rate_tag (models/account_move.py:219-220): an integral rate prints without
 * decimals ("18%"), any other rate prints as the float ("5.5%"). Python's
 * `int(value)` is only reached when `value == int(value)`.
 */
export function rateTag(value: number): string {
  return `${Number.isInteger(value) ? Math.trunc(value) : value}%`;
}
