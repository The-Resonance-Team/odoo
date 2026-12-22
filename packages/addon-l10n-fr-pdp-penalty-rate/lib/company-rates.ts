/**
 * Company-level choice between the manual and the automatic penalty rate.
 */

import type { IsoDate } from './dates';

export interface CompanyPenaltyRatesInput {
  /** `l10n_fr_pdp_late_payment_penalties_automatic`. */
  automatic: boolean;
  /** `company._get_peppol_edi_mode()`. */
  ediMode: string | null | undefined;
  /** `l10n_fr_pdp_manual_late_payment_penalties_rate`. */
  manualRate: number;
  periodStarts: Iterable<IsoDate>;
  /** The rate cache lookup, required when automatic rates are enabled. */
  getRates?: (periodStarts: readonly IsoDate[]) => Record<IsoDate, number>;
}

/**
 * Rates to use for a company's semester starts.
 *
 * Mirrors `res.company._l10n_fr_pdp_get_late_payment_penalties_rates`
 * (`l10n_fr_pdp_penalty_rate/models/res_company.py:38-43`): when automatic
 * updates are off or the EDI mode is `demo`, every period gets the manual
 * rate (`dict.fromkeys`); otherwise the rate cache is queried. The cache and
 * DB are injected through `getRates`.
 */
export function companyLatePaymentPenaltiesRates(
  input: CompanyPenaltyRatesInput,
): Record<IsoDate, number> {
  const periodStarts = [...input.periodStarts];
  if (!input.automatic || input.ediMode === 'demo') {
    return Object.fromEntries(periodStarts.map((periodStart) => [periodStart, input.manualRate]));
  }
  if (!input.getRates) {
    throw new Error('getRates is required when automatic rates are enabled');
  }
  return input.getRates(periodStarts);
}
