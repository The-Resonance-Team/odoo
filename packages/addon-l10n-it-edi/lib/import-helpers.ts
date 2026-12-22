// FatturaPA import arithmetic: withholding percentage, discounts, pension funds.
//
// Source: odoo-old/addons/l10n_it_edi/models/account_move.py
//   _l10n_it_edi_import_line (discounts and withholding percentage) :1935-2132
//   _get_pension_fund_tax_for_line  :2716-2751
//   _get_l10_it_edi_get_taxable_amount_from_summary_data :2753-2757

import { floatCompare, floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

import { xmlFloat } from './xml-values';

/**
 * The tax percentage correction of _l10n_it_edi_import_line (:2024-2028):
 * a -23% summary line whose real base is a fraction of the line total is
 * exported by Odoo as -11.5% (50%) or -4.6% (20%); the effective percentage
 * is recomputed from the matching DatiRiepilogo.
 */
export function effectiveWithholdingPercentage(
  prezzoTotale: number,
  summaryData: readonly { readonly aliquotaIva: number; readonly imponibileImporto: number }[],
): number {
  let percentage = -23.0;
  if (percentage === -23.0 && prezzoTotale) {
    for (const summary of summaryData) {
      if (summary.aliquotaIva === percentage && summary.imponibileImporto) {
        percentage = -floatRound(23.0 * (summary.imponibileImporto / prezzoTotale), {
          precisionDigits: 1,
        });
        break;
      }
    }
  }
  return percentage;
}

/** One ScontoMaggiorazione node reduced to its text values. */
export interface ItDiscountNode {
  readonly type?: string | null;
  readonly percentage?: string | null;
  readonly amount?: string | null;
}

/**
 * The discount loop of _l10n_it_edi_import_line (:2064-2088): each discount
 * applies to the running unit price (a percentage multiplies, an amount
 * subtracts; MG means a surcharge). The final discount percentage makes the
 * line total match the running price.
 */
export function applyImportDiscounts(input: {
  readonly priceUnit: number;
  readonly quantity: number;
  readonly rounding: number;
  readonly discounts: readonly ItDiscountNode[];
  readonly expectedTotal: number;
}): {
  readonly discount: number;
  readonly currentUnitPrice: number;
  readonly expectedTotal: number;
  readonly currentTotal: number;
  readonly mismatch: boolean;
} {
  let currentUnitPrice = input.priceUnit;
  if (
    input.discounts.length &&
    !floatIsZero(input.priceUnit, { precisionRounding: input.rounding })
  ) {
    for (const discount of input.discounts) {
      const discountSign = discount.type === 'MG' ? -1 : 1;
      const discountPercentage = xmlFloat(discount.percentage);
      if (
        discountPercentage &&
        !floatIsZero(discountPercentage, { precisionRounding: input.rounding })
      ) {
        currentUnitPrice *= (100 - discountSign * discountPercentage) / 100;
      } else {
        const discountAmount = xmlFloat(discount.amount);
        if (discountAmount) currentUnitPrice -= discountSign * discountAmount;
      }
    }
  }
  const currentTotal = currentUnitPrice * input.quantity;
  const mismatch =
    floatCompare(input.expectedTotal, currentTotal, { precisionRounding: input.rounding }) !== 0;
  const discount = input.priceUnit ? 100 - (100 * currentUnitPrice) / input.priceUnit : 0;
  return { discount, currentUnitPrice, expectedTotal: input.expectedTotal, currentTotal, mismatch };
}

/** _get_l10_it_edi_get_taxable_amount_from_summary_data (:2753-2757). */
export function taxableAmountFromSummaryData(imponibili: readonly number[]): number {
  return imponibili.reduce((total, value) => total + value, 0.0);
}

/** A pension fund tax, reduced to what the matching reads. */
export interface ItPensionTax {
  readonly id: number;
  readonly type: string;
  readonly amount: number;
}

/**
 * _get_pension_fund_tax_for_line (:2716-2751): the pension fund taxes of the
 * line's VAT rate and exemption reason. With AssoSoftware tags, only the line
 * whose AswCassPre tag names the same TCxx and rate is kept.
 * `pensionFundTaxes` is keyed by `${vatRate}|${exemptionReason}`, with an empty
 * reason part when there is none.
 */
export function pensionFundTaxForLine(input: {
  readonly taxRate: number;
  readonly exemptionReason: string | false;
  readonly pensionFundTaxes: ReadonlyMap<string, readonly ItPensionTax[]>;
  readonly hasAssoSoftwareTags?: boolean;
  readonly altriDati?: readonly {
    readonly tipoDato: string;
    readonly riferimentoTesto?: string | null;
  }[];
}): readonly ItPensionTax[] | null {
  if (!input.taxRate && !input.exemptionReason) return null;
  const taxes = input.pensionFundTaxes.get(`${input.taxRate}|${input.exemptionReason || ''}`);
  if (!taxes) return null;
  if (!input.hasAssoSoftwareTags) return taxes;

  const parent = (input.altriDati ?? []).find((data) => data.tipoDato.includes('AswCassPre'));
  if (!parent) return null;
  const reference = parent.riferimentoTesto;
  if (!reference) return taxes;
  const match = /^(TC\d{2}) \((\d+)%\)/.exec(reference);
  if (!match) return null;
  const rate = Number(match[2]);
  const filtered = taxes.filter(
    (tax) => tax.type === match[1] && floatCompare(rate, tax.amount, { precisionDigits: 2 }) === 0,
  );
  return filtered.length ? filtered : null;
}
