// Pure port of the wizard's currency rate.
// Sources: odoo-old/addons/l10n_in_boe/wizard/l10n_in_boe_wizard.py:73-81 and
// odoo-old/odoo/addons/base/models/res_currency.py:348-357
// (Odoo 20 @ 67611077d3ee).
import { convertUnrounded } from '@odoo/pkg-currency';
import type { RateRow } from '@odoo/pkg-currency';

export interface BoeCurrencyRateInput {
  /** `company_currency_id` */
  readonly companyCurrencyId: bigint;
  /** `currency_id` */
  readonly documentCurrencyId: bigint;
  /** The res.currency.rate rows, as @odoo/pkg-currency selects them. */
  readonly rates: readonly RateRow[];
  /** `move_ids.company_id.root_id` */
  readonly rootCompanyId: bigint;
  /** `l10n_in_shipping_bill_date` */
  readonly shippingBillDate: string | null;
  /** `fields.Date.today()` when the shipping bill date is empty. */
  readonly today: string;
}

/**
 * `_compute_invoice_currency_rate` (l10n_in_boe_wizard.py:73-81) through
 * `res.currency._get_conversion_rate` (res_currency.py:348-357): the rate
 * from the company currency to the document currency on the shipping bill
 * date or today. It is `from_currency.inverse_rate`, i.e. 1 / (from rate / to
 * rate); `convertUnrounded(1, ...)` keeps Odoo's operation order, and both
 * currencies equal short-circuits to 1.
 */
export function invoiceCurrencyRate(input: BoeCurrencyRateInput): number {
  const day = input.shippingBillDate || input.today;
  return convertUnrounded(
    1,
    input.companyCurrencyId,
    input.documentCurrencyId,
    input.rates,
    input.rootCompanyId,
    day,
  );
}
