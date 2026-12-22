// Port of the ETA currency-rate warning.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/res_currency_rate.py:8-23.

import { floatCompare, floatRound } from './rounding';

export interface EtaCurrencyRateWarning {
  readonly title: string;
  readonly message: string;
}

export interface EtaCurrencyRateInput {
  /** `company_id.account_fiscal_country_id.code`. */
  readonly fiscalCountryCode: string | null | undefined;
  /** `currency_id.name`, only used in the title. */
  readonly currencyName: string;
  /** `inverse_company_rate`: EGP per unit of the foreign currency. */
  readonly inverseCompanyRate: number;
}

/**
 * `_onchange_rate_warning` (res_currency_rate.py:11-23): for an Egyptian
 * company, ETA reads the rate at five decimals, so a finer rate is worth a
 * warning. Returns null when Odoo falls through to the base module's warning.
 */
export function etaCurrencyRateWarning(input: EtaCurrencyRateInput): EtaCurrencyRateWarning | null {
  if (input.fiscalCountryCode !== 'EG') return null;
  const rounded = floatRound(input.inverseCompanyRate, {
    precisionDigits: 5,
    roundingMethod: 'HALF-EVEN',
  });
  if (floatCompare(input.inverseCompanyRate, rounded, { precisionDigits: 10 }) === 0) return null;
  return {
    title: `Warning for ${input.currencyName}`,
    message:
      'Please make sure that the EGP per unit is within 5 decimal accuracy.\n' +
      'Higher decimal accuracy might lead to inconsistency with the ETA invoicing portal!',
  };
}
