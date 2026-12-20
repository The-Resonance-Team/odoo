// Pure Thailand tax invoice amounts.
//
// Source: odoo-old/addons/l10n_th/models/account_move.py (Odoo 20 @
// 67611077d3ee): _get_th_tax_invoice_base_lines :100-116,
// _get_th_tax_invoice_totals :118-147, _get_th_tax_invoice_line_data
// :149-179; the cash-basis tax-line aggregation of
// _create_l10n_th_tax_invoices_from_caba_entries :196-231. The move records,
// tax invoice create/write and report rendering stay in the caller.
import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';
import {
  computeBaseLinesTaxDetails,
  type BaseLineInput,
  type BaseLineWithDetails,
  type CompanyInput,
  type GroupTaxInput,
  type TaxInput,
} from '@odoo/pkg-tax';

import { flattenThTaxesHierarchy } from './tax-invoice';

/** A tax of an invoice line plus its display label (`invoice_label or name`). */
export type ThInvoiceTaxInput = (TaxInput | GroupTaxInput) & {
  readonly taxLabel?: string | null;
};

export interface ThUomConversion {
  /** `product_uom_id` and `product_id.uom_id`; a null unit is Odoo's empty recordset. */
  readonly from: UnitOfMeasure | null;
  readonly to: UnitOfMeasure | null;
  /** `decimal.precision` of 'Product Unit'; required when the conversion rounds. */
  readonly digits?: number;
}

export interface ThTaxInvoiceSourceLine extends Omit<BaseLineInput, 'taxes'> {
  readonly taxes: readonly ThInvoiceTaxInput[];
  /** `record.label` of the invoice line. */
  readonly label?: string | null;
  /** The printed quantity is converted from the line UoM to the product UoM. */
  readonly uom?: ThUomConversion | null;
  /** `product_uom_id.display_name`. */
  readonly uomDisplayName?: string | null;
}

/** A computed base line plus the display values the tax invoice reads. */
export interface ThTaxInvoiceBaseLine extends BaseLineWithDetails {
  readonly label: string | null;
  readonly quantityInProductUom: number;
  readonly productUom: string | null;
  readonly taxLabels: readonly string[];
}

/**
 * `_get_th_tax_invoice_base_lines` (:100-116): prepare the lines excluding
 * every withholding tax (the `filter_tax_function`), then compute and round
 * the tax details with pkg-tax (the `_add_tax_details_in_base_lines` +
 * `_round_base_lines_tax_details` pair). Exigibility is not filtered yet.
 */
export function getThTaxInvoiceBaseLines(
  lines: readonly ThTaxInvoiceSourceLine[],
  company: CompanyInput,
): readonly ThTaxInvoiceBaseLine[] {
  const prepared: BaseLineInput[] = lines.map((line) => {
    const excluded = new Set(line.excludedTaxIds ?? []);
    for (const tax of flattenThTaxesHierarchy(line.taxes)) {
      if (tax.isWithholdingTax) excluded.add(tax.id);
    }
    return { ...line, excludedTaxIds: [...excluded] };
  });
  return computeBaseLinesTaxDetails(prepared, company).map((details, index) => {
    const line = lines[index] as ThTaxInvoiceSourceLine;
    const uom = line.uom ?? null;
    const options = uom?.digits === undefined ? {} : { digits: uom.digits };
    return {
      ...details,
      label: line.label ?? null,
      quantityInProductUom: uom
        ? computeQuantity(uom.from, details.quantity, uom.to, options)
        : details.quantity,
      productUom: line.uomDisplayName ?? null,
      taxLabels: line.taxes
        .map((tax) => tax.taxLabel ?? null)
        .filter((label): label is string => label !== null && label !== ''),
    };
  });
}

export interface ThTaxGroupAmount {
  readonly groupName: string;
  readonly amount: number;
}

export interface ThTaxInvoiceTotals {
  readonly totalAmount: number;
  readonly vatAmount: number;
  readonly taxGroupAmounts: readonly ThTaxGroupAmount[];
}

/**
 * `_get_th_tax_invoice_totals` (:118-147): the untaxed total (including the
 * rounding delta) plus the taxes of one exigibility, aggregated per tax
 * group in first-seen order. The base lines must come from
 * getThTaxInvoiceBaseLines (already rounded).
 */
export function getThTaxInvoiceTotals(
  baseLines: readonly BaseLineWithDetails[],
  taxExigibility: 'on_invoice' | 'on_payment',
): ThTaxInvoiceTotals {
  const groups = new Map<number, ThTaxGroupAmount>();
  let totalExcluded = 0;
  let totalTaxAmount = 0;
  for (const baseLine of baseLines) {
    const taxDetails = baseLine.taxDetails;
    totalExcluded += taxDetails.totalExcludedCurrency + taxDetails.deltaTotalExcludedCurrency;
    for (const taxData of taxDetails.taxesData) {
      if (taxData.tax.taxExigibility !== taxExigibility) continue;
      const taxGroup = taxData.tax.taxGroup;
      if (!taxGroup) {
        throw new Error(`tax ${taxData.tax.id} has no tax group`);
      }
      const current = groups.get(taxGroup.id) ?? { groupName: taxGroup.name, amount: 0 };
      groups.set(taxGroup.id, {
        groupName: current.groupName,
        amount: current.amount + taxData.taxAmountCurrency,
      });
      totalTaxAmount += taxData.taxAmountCurrency;
    }
  }
  return {
    totalAmount: totalExcluded + totalTaxAmount,
    vatAmount: totalTaxAmount,
    taxGroupAmounts: [...groups.values()],
  };
}

export interface ThTaxInvoiceLine {
  /** Odoo's False is null. */
  readonly name: string | null;
  readonly quantity: number;
  readonly productUom: string | null;
  readonly priceUnit: number;
  readonly discount: number | '';
  readonly taxes: string;
  readonly totalAmount: number;
}

export interface ThTaxInvoiceLineData {
  readonly lines: readonly ThTaxInvoiceLine[];
  readonly totalTaxIncludedAmount: number;
}

/**
 * `_get_th_tax_invoice_line_data` (:149-179): one printed line per base
 * line. `totalTaxIncludedAmount` is not scaled by `ratio`, while the price
 * unit and the printed total are. The total is the tax-excluded amount in
 * 'tax_excluded' document mode, else the exigible tax plus that amount.
 */
export function getThTaxInvoiceLineData(
  baseLines: readonly ThTaxInvoiceBaseLine[],
  taxExigibility: 'on_invoice' | 'on_payment',
  ratio = 1.0,
): ThTaxInvoiceLineData {
  let totalTaxIncludedAmount = 0;
  const lines = baseLines.map((baseLine): ThTaxInvoiceLine => {
    const taxDetails = baseLine.taxDetails;
    const exigibleTaxAmount = taxDetails.taxesData
      .filter((taxData) => taxData.tax.taxExigibility === taxExigibility)
      .reduce((sum, taxData) => sum + taxData.taxAmountCurrency, 0);
    const totalExcluded = taxDetails.totalExcludedCurrency + taxDetails.deltaTotalExcludedCurrency;
    totalTaxIncludedAmount += exigibleTaxAmount + totalExcluded;
    return {
      name: baseLine.label,
      quantity: baseLine.quantityInProductUom,
      productUom: baseLine.productUom,
      priceUnit: baseLine.priceUnit * ratio,
      discount: baseLine.discount ? baseLine.discount : '',
      taxes: baseLine.taxLabels.join(', '),
      totalAmount:
        (baseLine.documentTaxMode === 'tax_excluded'
          ? totalExcluded
          : exigibleTaxAmount + totalExcluded) * ratio,
    };
  });
  return { lines, totalTaxIncludedAmount };
}

export interface ThTaxLineAmountInput {
  readonly taxGroup: { readonly id: unknown; readonly name: string } | null;
  readonly amountCurrency: number;
}

export interface ThCashBasisTaxAmounts {
  readonly taxGroupAmounts: readonly ThTaxGroupAmount[];
  readonly taxAmount: number;
}

/**
 * The tax-line loop of `_create_l10n_th_tax_invoices_from_caba_entries`
 * (:210-221): for each cash-basis tax line (tax_line_id set), the absolute
 * amount-currency per tax group, in first-seen order, and the total.
 */
export function getThCashBasisTaxGroupAmounts(
  taxLines: readonly ThTaxLineAmountInput[],
): ThCashBasisTaxAmounts {
  const groups = new Map<unknown, ThTaxGroupAmount>();
  let taxAmount = 0;
  for (const line of taxLines) {
    if (!line.taxGroup) {
      throw new Error('cash basis tax line has no tax group');
    }
    const amount = Math.abs(line.amountCurrency);
    const current = groups.get(line.taxGroup.id) ?? { groupName: line.taxGroup.name, amount: 0 };
    groups.set(line.taxGroup.id, {
      groupName: current.groupName,
      amount: current.amount + amount,
    });
    taxAmount += amount;
  }
  return { taxGroupAmounts: [...groups.values()], taxAmount };
}
