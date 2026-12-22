// Pure port of the wizard line amounts.
// Sources: odoo-old/addons/l10n_in_boe/wizard/l10n_in_boe_wizard.py:301-309
// and odoo-old/addons/account/models/account_tax.py compute_all
// (Odoo 20 @ 67611077d3ee).
import { computeAll } from '@odoo/pkg-tax';

import type { BoeLineAmountInput, BoeLineAmounts } from './types';

/**
 * `_compute_amounts` (l10n_in_boe_wizard.py:301-309): the taxable amount is
 * assessable value plus custom duty; with taxes and a non-zero taxable amount
 * the tax amount is `compute_all(taxable_amount, product=product_id)`'s
 * total_included minus total_excluded, else 0.
 *
 * `compute_all` is @odoo/pkg-tax. The product argument only feeds `code`
 * taxes and is not modelled (a Gap in docs/diff/l10n-in-boe.md); the currency
 * is the company currency, so the caller passes its rounding and the
 * company's rounding method.
 */
export function computeLineAmounts(input: BoeLineAmountInput): BoeLineAmounts {
  const taxableAmount = input.assessableValue + input.customDuty;
  if (input.taxIds.length && taxableAmount) {
    const taxes = computeAll({
      priceUnit: taxableAmount,
      quantity: 1,
      taxes: input.taxes,
      roundingMethod: input.roundingMethod,
      ...(input.precisionRounding === undefined
        ? {}
        : { precisionRounding: input.precisionRounding }),
    });
    return { taxableAmount, taxAmount: taxes.totalIncluded - taxes.totalExcluded };
  }
  return { taxableAmount, taxAmount: 0.0 };
}
