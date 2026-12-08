// Port of `_add_accounting_data_in_base_lines_tax_details` (odoo-old/addons/account/models/account_tax.py
// :2548-2559): for every base line of a document, the repartition lines of each tax data with their amounts,
// accounts, tags and accounting grouping keys, and the tags of the base line. It runs on the rounded
// document amounts (`tax_amount_currency` and `tax_amount`) where `computeAll` runs on the raw ones, and
// shares `addAccountingData` with it. The input lines are not modified.

import { addAccountingData } from './accounting-data';
import { defaultHooks, type TaxComputationHooks } from './hooks';
import { hooksForOptions, type TaxOptionContext } from './tax-option-effects';
import type { TaxOptionId } from './tax-options';

import type {
  BaseLineTaxData,
  BaseLineTaxRepData,
  BaseLineWithDetails,
  CompanyInput,
} from './document-types';

export interface AccountingDataOptions {
  /** `include_caba_tags`: cash-basis taxes contribute their tags and their own account too. */
  readonly includeCabaTags?: boolean;
  /** Tax options of ADR 0012 applied to the grouping-key seam; absent is Odoo core. */
  readonly enabledOptions?: Iterable<TaxOptionId>;
  readonly optionContext?: TaxOptionContext;
}

export function addAccountingDataWith(
  baseLines: readonly BaseLineWithDetails[],
  company: CompanyInput,
  options: AccountingDataOptions,
  hooks: TaxComputationHooks,
): BaseLineWithDetails[] {
  return baseLines.map((baseLine) => {
    const { taxesData } = baseLine.taxDetails;
    const accounting = addAccountingData(
      taxesData.map((data) => ({
        data,
        sources: {
          currencyAmount: data.taxAmountCurrency,
          companyAmount: data.taxAmount,
          currencyTarget: data.taxAmountCurrency,
          companyTarget: data.taxAmount,
        },
      })),
      {
        isRefund: baseLine.isRefund ?? false,
        includeCabaTags: options.includeCabaTags ?? false,
        productTagIds: baseLine.productTagIds ?? [],
        currencyRounding: baseLine.currency.rounding,
        companyRounding: company.currency.rounding,
        baseAccountId: baseLine.accountId ?? null,
      },
    );
    const baseLineGroupingKey = hooks.baseLineGroupingKey(baseLine);
    const withReps: BaseLineTaxData[] = taxesData.map((data, i) => ({
      ...data,
      taxRepsData: accounting.repsData[i]!.map((repData): BaseLineTaxRepData => {
        const partial = {
          rep: repData.rep,
          account: repData.account,
          taxes: data.taxes,
          taxTags: repData.tagIds,
        };
        return {
          ...partial,
          taxAmountCurrency: repData.taxAmountCurrency,
          taxAmount: repData.taxAmount,
          groupingKey: hooks.repartitionGroupingKey(baseLine, baseLineGroupingKey, data, partial),
        };
      }),
    }));
    return {
      ...baseLine,
      taxTagIds: accounting.baseTags,
      taxDetails: { ...baseLine.taxDetails, taxesData: withReps },
    };
  });
}

export const addAccountingDataInBaseLinesTaxDetails = (
  baseLines: readonly BaseLineWithDetails[],
  company: CompanyInput,
  options: AccountingDataOptions = {},
): BaseLineWithDetails[] =>
  addAccountingDataWith(
    baseLines,
    company,
    options,
    options.enabledOptions
      ? hooksForOptions(options.enabledOptions, options.optionContext)
      : defaultHooks,
  );
