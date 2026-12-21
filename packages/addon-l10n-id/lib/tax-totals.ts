import type { TaxTotalsSubtotal, TaxTotalsSummary, TaxTotalsTaxGroup } from '@odoo/pkg-tax';

/**
 * l10n_id _compute_tax_totals display adjustment
 * (odoo-old/addons/l10n_id/models/account_move.py:107-153).
 *
 * For sale documents dated 2025-01-01 or later the non-luxury tax base is shown
 * as 11/12 of the computed base (DPP), because the 12% rate applies to 11/12 of
 * the base and keeps the effective 11% tax. The VAT-collector group's base is
 * hidden instead (its tax is collected by a third party, so the base would not
 * match the tax amount). Odoo mutates `move.tax_totals` in place; this port
 * returns a new summary and leaves the input untouched.
 *
 * Odoo reads the groups through account.chart.template.ref per company; the
 * caller resolves them and passes their ids (null when not found).
 */

/** The tax group with its base-display fields rewritten. */
export interface IdTaxTotalsTaxGroup extends Omit<
  TaxTotalsTaxGroup,
  'groupName' | 'displayBaseAmount' | 'displayBaseAmountCurrency'
> {
  readonly groupName: string;
  readonly displayBaseAmount: number | null;
  readonly displayBaseAmountCurrency: number | null;
}

export interface IdTaxTotalsSubtotal extends Omit<TaxTotalsSubtotal, 'taxGroups'> {
  readonly taxGroups: readonly IdTaxTotalsTaxGroup[];
}

export interface IdTaxTotalsSummary extends Omit<TaxTotalsSummary, 'subtotals' | 'sameTaxBase'> {
  readonly subtotals: readonly IdTaxTotalsSubtotal[];
  readonly sameTaxBase: boolean;
}

export interface IdTaxTotalsAdjustmentInput {
  readonly taxTotals: TaxTotalsSummary;
  /** `move.is_sale_document()`: only out_invoice/out_refund/out_receipt are adjusted. */
  readonly isSaleDocument: boolean;
  /** `move.invoice_date` (a Date field); null when unset. */
  readonly invoiceDate: string | Date | null;
  /** Id of the company's `l10n_id_tax_group_non_luxury_goods`, or null if absent. */
  readonly nonLuxuryTaxGroupId: number | null;
  /** Id of the company's `l10n_id_tax_group_vat_collector`, or null if absent. */
  readonly vatCollectorTaxGroupId: number | null;
}

/** Odoo compares `invoice_date >= fields.Date.to_date('2025-01-01')`. */
export const ID_TAX_BASE_CHANGE_DATE = '2025-01-01';

function dateKey(value: string | Date): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

/**
 * Returns the tax totals a sale move would display. The non-luxury base and
 * its currency counterpart become 11/12 of their value and the group name gains
 * " (on DPP)" only when the group exists and the invoice date is on/after
 * 2025-01-01; a null base stays null (Odoo would raise on it, but a percent
 * group always has one). The VAT-collector group's bases become null whatever
 * the date. `sameTaxBase` becomes false only when the non-luxury base changed.
 */
export function adjustIdTaxTotals(input: IdTaxTotalsAdjustmentInput): IdTaxTotalsSummary {
  const { taxTotals, nonLuxuryTaxGroupId, vatCollectorTaxGroupId } = input;
  if (!input.isSaleDocument) return copySummary(taxTotals);
  const usesNewTaxBaseComputation =
    input.invoiceDate !== null && dateKey(input.invoiceDate) >= ID_TAX_BASE_CHANGE_DATE;
  let changeTaxBase = false;
  const subtotals = taxTotals.subtotals.map((subtotal) => ({
    ...subtotal,
    taxGroups: subtotal.taxGroups.map((taxGroup): IdTaxTotalsTaxGroup => {
      let adjusted: IdTaxTotalsTaxGroup = taxGroup;
      if (
        nonLuxuryTaxGroupId !== null &&
        usesNewTaxBaseComputation &&
        taxGroup.id === nonLuxuryTaxGroupId
      ) {
        adjusted = {
          ...adjusted,
          displayBaseAmount:
            adjusted.displayBaseAmount === null ? null : adjusted.displayBaseAmount * (11 / 12),
          displayBaseAmountCurrency:
            adjusted.displayBaseAmountCurrency === null
              ? null
              : adjusted.displayBaseAmountCurrency * (11 / 12),
          groupName: `${adjusted.groupName} (on DPP)`,
        };
        changeTaxBase = true;
      }
      if (vatCollectorTaxGroupId !== null && taxGroup.id === vatCollectorTaxGroupId) {
        adjusted = {
          ...adjusted,
          displayBaseAmount: null,
          displayBaseAmountCurrency: null,
        };
      }
      return adjusted;
    }),
  }));
  return {
    ...taxTotals,
    subtotals,
    sameTaxBase: changeTaxBase ? false : taxTotals.sameTaxBase,
  };
}

function copySummary(taxTotals: TaxTotalsSummary): IdTaxTotalsSummary {
  return {
    ...taxTotals,
    subtotals: taxTotals.subtotals.map((subtotal) => ({
      ...subtotal,
      taxGroups: subtotal.taxGroups.map((group) => ({ ...group })),
    })),
  };
}
