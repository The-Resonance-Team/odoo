// Port of Odoo 20 `account.tax.compute_all` for percent, division and fixed taxes, price included
// or excluded, with `round_per_line` or `round_globally`, in one currency, with repartition lines,
// reverse charge, tags and cash-basis taxes.
// Source: odoo-old/addons/account/models/account_tax.py
//   compute_all :4872-4989 and `_add_accounting_data_to_base_line_tax_details` :2413-2565, in
//   accounting-data.ts. The taxes themselves come from `getTaxDetails`.
//
// Floating point: see get-tax-details.ts and accounting-data.ts. Every rounding goes through floatRound.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { addAccountingData } from './accounting-data';
import { getTaxDetails } from './get-tax-details';

import type { TaxData, ComputeAllInput, ComputeAllResult } from './types';

const DEFAULT_PRECISION_ROUNDING = 0.01;

export function computeAll(input: ComputeAllInput): ComputeAllResult {
  const precisionRounding = input.precisionRounding ?? DEFAULT_PRECISION_ROUNDING;
  const companyRounding = input.companyPrecisionRounding ?? precisionRounding;
  const roundPerLine = input.roundingMethod === 'round_per_line';
  const details = getTaxDetails(input);

  // With `compute_all_use_raw_base_lines`, Odoo reads the raw amounts of `_add_tax_details_in_base_line`
  // (rate 1.0): `raw_tax_amount_currency` is the tax amount, `raw_tax_amount` that amount rounded in the
  // company currency for `round_per_line`. The company amounts of the lines multiply `tax_data['tax_amount']`.
  const accounting = addAccountingData(
    details.taxesData.map((data) => ({
      data,
      sources: {
        currencyAmount: data.taxAmount,
        companyAmount: data.taxAmount,
        currencyTarget: data.taxAmount,
        companyTarget: roundPerLine
          ? floatRound(data.taxAmount, { precisionRounding: companyRounding })
          : data.taxAmount,
      },
    })),
    {
      isRefund: input.isRefund ?? false,
      includeCabaTags: input.includeCabaTags ?? false,
      productTagIds: input.productTagIds ?? [],
      currencyRounding: precisionRounding,
      companyRounding,
      baseAccountId: null,
    },
  );

  // `total_void` starts as the untaxed total and adds the lines that have no account.
  let totalVoid = details.totalExcluded;
  const taxesData: TaxData[] = details.taxesData.flatMap((data, i) =>
    accounting.repsData[i]!.map((repData) => {
      if (repData.rep.accountId === null) totalVoid += repData.taxAmountCurrency;
      return {
        taxId: data.tax.id,
        groupTaxId: data.groupTaxId,
        baseAmount: data.baseAmount,
        taxAmount: repData.taxAmountCurrency,
        priceInclude: data.originalPriceInclude,
        accountId: repData.account,
        taxRepartitionLineId: repData.rep.id,
        useInTaxClosing: repData.rep.useInTaxClosing,
        isReverseCharge: data.isReverseCharge,
        taxExigibility: data.tax.taxExigibility ?? 'on_invoice',
        tagIds: repData.tagIds,
        taxIds: data.taxes.map((tax) => tax.id),
      };
    }),
  );

  // Both totals are rounded with `currency.round` (context round_base defaults to True).
  return {
    totalExcluded: floatRound(details.totalExcluded, { precisionRounding }),
    totalIncluded: floatRound(details.totalIncluded, { precisionRounding }),
    totalVoid,
    baseTags: accounting.baseTags,
    taxesData,
  };
}
