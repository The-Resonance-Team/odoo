/**
 * State default tax rates of l10n_us_account template_us.py:20-72.
 *
 * Odoo picks a company's default sale/purchase taxes from its state code and
 * falls back to 6% (the most common US rate) when no state is set.
 */

/** The sale/purchase default tax xmlids. */
export interface UsDefaultTaxes {
  readonly sale: string;
  readonly purchase: string;
}

const pair = (rate: string): UsDefaultTaxes => ({
  sale: `account_tax_us_sale_${rate}`,
  purchase: `account_tax_us_purchase_${rate}`,
});

/**
 * State code to tax rate suffix, transcribed from template_us.py:20-72.
 * Every entry pairs a sale tax with the purchase tax of the same rate.
 */
const STATE_TAX_RATES: Readonly<Record<string, string>> = {
  AL: '4',
  AK: '0',
  AZ: '5_6',
  AR: '6_5',
  CA: '7_25',
  CO: '2_9',
  CT: '6_35',
  DE: '0',
  FL: '6',
  GA: '4',
  HI: '4',
  ID: '6',
  IL: '6_25',
  IN: '7',
  IA: '6',
  KS: '6_5',
  KY: '6',
  LA: '5',
  ME: '5_5',
  MD: '6',
  MA: '6_25',
  MI: '6',
  MN: '6_875',
  MS: '7',
  MO: '4_225',
  MT: '0',
  NE: '5_5',
  NV: '6_85',
  NH: '0',
  NJ: '6_625',
  NM: '4_875',
  NY: '4',
  NC: '4_75',
  ND: '5',
  OH: '5_75',
  OK: '4_5',
  OR: '0',
  PA: '6',
  RI: '7',
  SC: '6',
  SD: '4_2',
  TN: '7',
  TX: '6_25',
  UT: '6_1',
  VT: '6',
  VA: '5_3',
  WA: '6_5',
  WV: '6',
  WI: '5',
  WY: '4',
  DC: '6',
};

export const US_STATE_DEFAULT_TAXES: Readonly<Record<string, UsDefaultTaxes>> = Object.fromEntries(
  Object.entries(STATE_TAX_RATES).map(([state, rate]) => [state, pair(rate)]),
);

/** The fallback when the company has no state: 6%, the most common US rate. */
export const US_DEFAULT_TAXES: UsDefaultTaxes = pair('6');

/**
 * The default sale/purchase taxes for a company state
 * (template_us.py:20-72). An unset or unknown state code falls back to 6%.
 * Odoo compares res.country.state.code exactly; this does not normalize case.
 */
export function usDefaultTaxes(stateCode: string | null | undefined): UsDefaultTaxes {
  if (
    stateCode !== null &&
    stateCode !== undefined &&
    Object.hasOwn(US_STATE_DEFAULT_TAXES, stateCode)
  ) {
    return US_STATE_DEFAULT_TAXES[stateCode] as UsDefaultTaxes;
  }
  return US_DEFAULT_TAXES;
}
