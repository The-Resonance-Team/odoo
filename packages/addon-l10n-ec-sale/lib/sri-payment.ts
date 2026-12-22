import type { SriPaymentId } from './types';

/**
 * SRI payment xmlid selected by a payment method code.
 *
 * Ported from `l10n_ec_sale/models/payment_method.py:22-32`
 * (`_compute_l10n_ec_sri_payment_id`). Each branch resolves one xmlid with
 * `env.ref(..., raise_if_not_found=False)`: a missing record becomes False,
 * represented here as null. Any other code also yields False.
 */
export function sriPaymentXmlidForPaymentMethodCode(
  code: string | null | undefined,
): string | null {
  switch (code) {
    case 'card':
      return 'l10n_ec.P19';
    case 'bank_transfer':
      return 'l10n_ec.P20';
    case 'bank_account':
      return 'l10n_ec.P21';
    default:
      return null;
  }
}

/**
 * `fiscal_country_codes` default: the current companies' fiscal country codes
 * joined with a comma.
 *
 * Ported from `l10n_ec_sale/models/payment_method.py:9-10` and `:20`
 * (`_get_fiscal_country_codes`). Odoo maps `account_fiscal_country_id.code`
 * over `env.companies` (one entry per company, duplicates kept) and joins
 * with ','. A company without a fiscal country would make Python's join
 * raise, so the parameter requires strings.
 */
export function fiscalCountryCodes(codes: readonly string[]): string {
  return codes.join(',');
}

/** The fields `l10n_ec.sri.payment` orders on. */
export interface SriPaymentRow {
  readonly id: SriPaymentId;
  readonly sequence: number;
}

function compareIds(left: SriPaymentId, right: SriPaymentId): number {
  const a = BigInt(left);
  const b = BigInt(right);
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The `l10n_ec_sri_payment_id` default: `search([], limit=1)` on
 * `l10n_ec.sri.payment`.
 *
 * Ported from `l10n_ec_sale/models/sale_order.py:7-12` together with
 * `l10n_ec/models/l10n_ec_sri_payment.py:11` (`_order = "sequence, id"`).
 * `rows` must already be filtered like Odoo's search (active records; sudo
 * only bypasses access rules), and this returns the first row under that
 * order.
 */
export function firstSriPayment<T extends SriPaymentRow>(rows: readonly T[]): T | null {
  let first: T | null = null;
  for (const row of rows) {
    if (
      first === null ||
      row.sequence < first.sequence ||
      (row.sequence === first.sequence && compareIds(row.id, first.id) < 0)
    ) {
      first = row;
    }
  }
  return first;
}
