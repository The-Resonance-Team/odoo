// Applies enabled tax options to the computation hooks in catalog order
// (ADR 0012). Each option is one Odoo override; with none enabled the hooks
// are Odoo's defaults. See tax-options.ts for the catalog contract.
import { defaultHooks, type TaxComputationHooks } from './hooks';
import { validateOptionSet, type TaxOptionId } from './tax-options';

import type { BaseLineInput } from './document-types';
import type { TaxInput } from './types';

export interface TaxOptionContext {
  /** `company.account_fiscal_country_id.code`. */
  readonly fiscalCountryCode?: string | null;
  /** `company.chart_template`. */
  readonly chartTemplate?: string | null;
  /** `base_line['calculate_withholding_taxes']` (default false). */
  readonly calculateWithholdingTaxes?: boolean;
}

/**
 * The `filter_tax_function` an option set builds: withholding taxes are
 * dropped unless the base line asks for them. With the option disabled the
 * filter keeps every tax.
 */
export function optionLineFilter(
  enabled: Iterable<TaxOptionId>,
  context: TaxOptionContext = {},
): (tax: TaxInput, baseLine?: BaseLineInput) => boolean {
  const options = validateOptionSet(enabled);
  if (!options.includes('withholding-taxes-excluded-from-totals')) return () => true;
  return (tax, baseLine) =>
    tax.isWithholdingTax !== true ||
    context.calculateWithholdingTaxes === true ||
    baseLine?.calculateWithholdingTaxes === true;
}

function withKeepZeroLine(
  hooks: TaxComputationHooks,
  shouldKeep: (
    baseLine: BaseLineInput,
    taxData: Parameters<TaxComputationHooks['repartitionGroupingKey']>[2],
  ) => boolean,
): TaxComputationHooks {
  return {
    ...hooks,
    repartitionGroupingKey: (baseLine, baseLineGroupingKey, taxData, repData) => {
      const key = hooks.repartitionGroupingKey(baseLine, baseLineGroupingKey, taxData, repData);
      return shouldKeep(baseLine, taxData) ? { ...key, keepZeroLine: true } : key;
    },
  };
}

/**
 * The hooks of an option set, applied in catalog order over `base`
 * (Odoo's defaults). `validateOptionSet` rejects conflicts and returns the
 * declared order, so the result does not depend on the caller's order.
 */
export function hooksForOptions(
  enabled: Iterable<TaxOptionId>,
  context: TaxOptionContext = {},
  base: TaxComputationHooks = defaultHooks,
): TaxComputationHooks {
  const options = validateOptionSet(enabled);
  const lineFilter = optionLineFilter(options, context);
  let hooks: TaxComputationHooks = {
    ...base,
    filterTax: (tax, baseLine) => base.filterTax(tax, baseLine) && lineFilter(tax, baseLine),
  };
  if (options.includes('us-keep-zero-tax-lines')) {
    hooks = withKeepZeroLine(
      hooks,
      () => context.fiscalCountryCode === 'US' && context.chartTemplate === 'us',
    );
  }
  if (options.includes('ar-keep-zero-withholding-lines')) {
    hooks = withKeepZeroLine(hooks, (baseLine) =>
      baseLine.taxes.some((tax) => tax.isWithholdingTax === true),
    );
  }
  if (options.includes('pt-included-rounding')) {
    hooks = { ...hooks, roundingMode: 'included' };
  }
  return hooks;
}
