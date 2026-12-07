// The seams of the document tax computation, with Odoo's behavior as the default. Internal: not exported from
// index.ts (the option tickets #83-#88 export what they need). Each hook is a function Odoo lets a module
// override (`_prepare_base_line_for_taxes_computation`, `_prepare_base_line_grouping_key`,
// `_prepare_base_line_tax_repartition_grouping_key`, the `mode` of `_round_tax_details_*`, and a base line's
// `filter_tax_function`).

import {
  prepareBaseLineGroupingKey,
  prepareBaseLineTaxRepartitionGroupingKey,
} from './grouping-keys';

import type { BaseLineInput } from './document-types';
import type { TaxInput } from './types';

/**
 * `mode` of `_round_tax_details_tax_amounts` and `_round_tax_details_base_lines`.
 * 'mixed' is Odoo's default; 'included' is forced by the Portugal tax option
 * (l10n_pt). Odoo's 'excluded' mode is not ported (nothing enables it).
 */
export type RoundingMode = 'mixed' | 'included';

export interface TaxComputationHooks {
  readonly prepareBaseLine: (baseLine: BaseLineInput) => BaseLineInput;
  readonly baseLineGroupingKey: typeof prepareBaseLineGroupingKey;
  readonly repartitionGroupingKey: typeof prepareBaseLineTaxRepartitionGroupingKey;
  readonly roundingMode: RoundingMode;
  /** False drops the tax from the computation, like `filter_tax_function`. */
  readonly filterTax: (tax: TaxInput, baseLine: BaseLineInput) => boolean;
}

// `_prepare_base_line_for_taxes_computation` loads each field with `extra_values[field] or fallback`
// (account_tax.py:1583-1584), so a falsy value (0, -0) becomes the fallback: +0.0 for the price unit,
// the quantity and the discount, 1.0 for the rate. Python's NaN is truthy, hence `!== 0`.
const orFallback = (value: number | undefined, fallback: number): number =>
  value !== undefined && value !== 0 ? value : fallback;

function prepareBaseLine(baseLine: BaseLineInput): BaseLineInput {
  return {
    ...baseLine,
    priceUnit: orFallback(baseLine.priceUnit, 0.0),
    quantity: orFallback(baseLine.quantity, 0.0),
    discount: orFallback(baseLine.discount, 0.0),
    rate: orFallback(baseLine.rate, 1.0),
  };
}

export const defaultHooks: TaxComputationHooks = {
  prepareBaseLine,
  baseLineGroupingKey: prepareBaseLineGroupingKey,
  repartitionGroupingKey: prepareBaseLineTaxRepartitionGroupingKey,
  roundingMode: 'mixed',
  filterTax: (tax, baseLine) => !(baseLine.excludedTaxIds ?? []).includes(tax.id),
};
