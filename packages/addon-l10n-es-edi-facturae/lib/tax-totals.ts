// Invoice-level tax totals for the Facturae payload.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:495-511
// (Odoo 20 @ 67611077d3ee), the tax loop of export_facturae. The Odoo tax
// engine that aggregates the base lines stays in the caller; this module
// turns the aggregated groups into the invoice <Tax> nodes and totals.

import { getTaxNodeFromTaxData, type TaxNode, type TaxRecordRef } from './totals';

/** The tax aggregation key of the invoice-level totals. */
export interface TaxGroupingKey {
  readonly taxEsType?: string | null;
  readonly taxRate: number;
  readonly taxAmountType?: string | null;
}

/** One aggregated tax group at invoice level. */
export interface InvoiceTaxEntry {
  readonly groupingKey: TaxGroupingKey | null;
  readonly taxRecord: TaxRecordRef | null;
  readonly baseAmountCurrency: number;
  readonly baseAmount: number;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
}

/** The invoice-level tax node profile. */
export interface InvoiceTaxTotals {
  readonly TaxOutputs: TaxNode[];
  readonly TaxesWithheld: TaxNode[];
  readonly TotalTaxOutputs: number;
  readonly TotalTaxesWithheld: number;
}

/** Currency roundings for the invoice-level tax nodes. */
export interface InvoiceTaxTotalsOptions {
  readonly currencyRounding: number;
  readonly companyCurrencyRounding: number;
}

/**
 * The tax loop of export_facturae (account_move.py:495-511): one node per
 * aggregated group, a negative rate means withholding, the totals add or
 * subtract the group tax amount and the withheld total is made positive.
 */
export function computeInvoiceTaxTotals(
  entries: readonly InvoiceTaxEntry[],
  options: InvoiceTaxTotalsOptions,
): InvoiceTaxTotals {
  const TaxOutputs: TaxNode[] = [];
  const TaxesWithheld: TaxNode[] = [];
  let TotalTaxOutputs = 0;
  let TotalTaxesWithheld = 0;
  for (const entry of entries) {
    if (!entry.groupingKey || !entry.taxRecord) continue;
    const node = getTaxNodeFromTaxData(
      {
        taxRecord: entry.taxRecord,
        baseAmountCurrency: entry.baseAmountCurrency,
        baseAmount: entry.baseAmount,
        taxAmountCurrency: entry.taxAmountCurrency,
        taxAmount: entry.taxAmount,
      },
      { round: true, ...options },
    );
    if (entry.groupingKey.taxRate < 0) {
      TaxesWithheld.push(node);
      TotalTaxesWithheld -= entry.taxAmountCurrency;
    } else {
      TaxOutputs.push(node);
      TotalTaxOutputs += entry.taxAmountCurrency;
    }
  }
  return {
    TaxOutputs,
    TaxesWithheld,
    TotalTaxOutputs,
    TotalTaxesWithheld: Math.abs(TotalTaxesWithheld),
  };
}
