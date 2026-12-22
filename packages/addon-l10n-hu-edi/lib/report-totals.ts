// Pure port of `_l10n_hu_get_invoice_totals_for_report` of Odoo 20
// l10n_hu_edi (odoo-old/addons/l10n_hu_edi/models/account_move.py:1028-1076).
// The tax-totals dict is passed and returned as data; the formatted amount is
// presentation and is not produced here.

import { currencyRound, type CurrencyLike } from './format';

/** Odoo `account.move.tax_totals` shape, kept open like the ORM dict. */
export interface HuTaxTotals {
  subtotals?: Array<HuTaxTotalsSubtotal & Record<string, unknown>>;
  total_vat_amount_in_huf?: number;
  [key: string]: unknown;
}

export interface HuTaxTotalsSubtotal {
  tax_groups?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface HuReportTotalsInput {
  readonly taxTotals?: HuTaxTotals | null;
  readonly isRefund: boolean;
  readonly companyCurrencyIsHuf: boolean;
  /** `_l10n_hu_get_currency_rate()` (HUF per invoice currency unit). */
  readonly hufRate: number;
  /** Tax lines carrying a NAV VAT tax type. */
  readonly vatLines: readonly { readonly balance: number; readonly amountCurrency: number }[];
  readonly isPurchaseDocument: boolean;
  readonly hufCurrency: CurrencyLike;
}

const FIELDS_TO_REVERSE: ReadonlySet<string> = new Set([
  'base_amount_currency',
  'base_amount',
  'display_base_amount_currency',
  'display_base_amount',
  'tax_amount_currency',
  'tax_amount',
  'total_amount_currency',
  'total_amount',
  'cash_rounding_base_amount_currency',
  'cash_rounding_base_amount',
]);

function invertDict(dictionary: Record<string, unknown>): void {
  for (const key of Object.keys(dictionary)) {
    if (FIELDS_TO_REVERSE.has(key)) dictionary[key] = -(dictionary[key] as number);
  }
}

/**
 * huReportTaxTotals (account_move.py:1028-1076): for a refund the tax totals
 * are negated, then the NAV VAT total is summed in HUF and signed by the move
 * direction. The returned `total_vat_amount_in_huf` uses Odoo's dict key.
 */
export function huReportTaxTotals(input: HuReportTotalsInput): HuTaxTotals | null | undefined {
  if (!input.taxTotals) return input.taxTotals;
  const totals: HuTaxTotals = { ...input.taxTotals };

  if (input.isRefund) {
    invertDict(totals);
    totals.subtotals = (totals.subtotals ?? []).map((subtotal) => {
      const nextSubtotal: HuTaxTotalsSubtotal = { ...subtotal };
      invertDict(nextSubtotal);
      nextSubtotal.tax_groups = (nextSubtotal.tax_groups ?? []).map((taxGroup) => {
        const nextGroup = { ...taxGroup };
        invertDict(nextGroup);
        return nextGroup;
      });
      return nextSubtotal;
    });
  }

  const vatHuf = input.companyCurrencyIsHuf
    ? input.vatLines.reduce((sum, line) => sum + line.balance, 0)
    : input.vatLines.reduce(
        (sum, line) => sum + currencyRound(input.hufCurrency, input.hufRate * line.amountCurrency),
        0,
      );

  totals.total_vat_amount_in_huf =
    currencyRound(input.hufCurrency, vatHuf) * (input.isPurchaseDocument ? 1 : -1);
  return totals;
}
