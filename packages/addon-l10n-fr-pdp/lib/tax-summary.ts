// Pure Flow 10 tax-summary aggregation of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/pdp_flow_xml_builder.py:10-21,469-538

import { floatRound } from '@odoo/pkg-currency/float-round';

/** Distinguishes fixed charges from the None key for lines without VAT. */
export const FIXED_CHARGE_SUBTOTAL = 'fixed_charge';

const NONE_SUBTOTAL = 'none';

export interface TaxLike {
  readonly id: number;
  readonly amountType: string;
  readonly amount: number;
  /** account.tax._l10n_fr_pdp_is_oss(), resolved from the repartition tags. */
  readonly isOss?: boolean;
}

export interface LineTaxResultItem {
  readonly id: number;
  readonly base: number;
  readonly amount: number;
  /** Tax ids this tax applies on (tax_ids of the tax data). */
  readonly taxIds: readonly number[];
}

export interface LineTaxResult {
  readonly totalExcluded: number;
  readonly taxes: readonly LineTaxResultItem[];
}

export interface FlowLineInput {
  readonly displayType: string | null;
  readonly currencyRounding: number;
  readonly taxResult: LineTaxResult;
  readonly usesForeignVat: boolean;
  readonly taxesById: ReadonlyMap<number, TaxLike>;
  readonly aggregationKey?: string;
}

export interface TaxSubtotal {
  readonly key: string;
  readonly tax: TaxLike | null;
  readonly taxableAmount: number;
  readonly taxAmount: number;
  readonly taxCategoryCode: string | null;
  readonly exemptionReason: string | null;
  readonly exemptionCode: string | null;
}

export interface TaxSummary {
  readonly taxableAmountTotal: number;
  readonly taxTotal: number;
  readonly subtotals: readonly TaxSubtotal[];
}

export interface TaxSummaryOptions {
  readonly lineValidation?: (line: FlowLineInput) => boolean;
  readonly aggregation?: (line: FlowLineInput) => string;
  readonly getTaxCode?: (tax: TaxLike | null) => {
    readonly code: string;
    readonly exemptionCode: string | null;
    readonly exemptionReason: string | null;
  };
}

interface MutableSubtotal {
  key: string;
  tax: TaxLike | null;
  taxableAmount: number;
  taxAmount: number;
  taxCategoryCode: string | null;
  exemptionReason: string | null;
  exemptionCode: string | null;
}

interface MutableSummary {
  taxableAmountTotal: number;
  taxTotal: number;
  subtotals: Map<string, MutableSubtotal>;
}

function toTaxSummary(summary: MutableSummary): TaxSummary {
  return {
    taxableAmountTotal: summary.taxableAmountTotal,
    taxTotal: summary.taxTotal,
    subtotals: [...summary.subtotals.values()].map((subtotal) => ({ ...subtotal })),
  };
}

/**
 * _get_tax_summary (pdp_flow_xml_builder.py:469-538): totals and per-tax
 * subtotals over product lines. A line with no VAT tax is keyed None; fixed
 * charges that no VAT tax already includes are keyed 'fixed_charge'. Tax
 * results come from the tax engine, which is pkg-tax's job; `taxesById` must
 * hold every tax the results reference.
 */
export function getTaxSummary(
  lines: readonly FlowLineInput[],
  options: TaxSummaryOptions & { readonly aggregation: (line: FlowLineInput) => string },
): Map<string, TaxSummary>;
export function getTaxSummary(
  lines: readonly FlowLineInput[],
  options?: TaxSummaryOptions,
): TaxSummary;
export function getTaxSummary(
  lines: readonly FlowLineInput[],
  options: TaxSummaryOptions = {},
): TaxSummary | Map<string, TaxSummary> {
  const summaries = new Map<string, MutableSummary>();
  const getSummary = (key: string): MutableSummary => {
    let summary = summaries.get(key);
    if (!summary) {
      summary = { taxableAmountTotal: 0, taxTotal: 0, subtotals: new Map() };
      summaries.set(key, summary);
    }
    return summary;
  };
  const getSubtotal = (
    summary: MutableSummary,
    key: string,
    tax: TaxLike | null,
  ): MutableSubtotal => {
    let subtotal = summary.subtotals.get(key);
    if (!subtotal) {
      subtotal = {
        key,
        tax,
        taxableAmount: 0,
        taxAmount: 0,
        taxCategoryCode: null,
        exemptionReason: null,
        exemptionCode: null,
      };
      summary.subtotals.set(key, subtotal);
    }
    return subtotal;
  };

  for (const line of lines) {
    if (
      line.displayType !== 'product' ||
      (options.lineValidation && !options.lineValidation(line))
    ) {
      continue;
    }
    const summary = getSummary(options.aggregation ? options.aggregation(line) : '');
    const taxItems = line.taxResult.taxes;
    const taxesById = line.taxesById;
    const vatTaxIds = new Set(
      taxItems
        .map((item) => taxesById.get(item.id))
        .filter((tax) => tax && tax.amountType !== 'fixed')
        .map((tax) => (tax as TaxLike).id),
    );
    if (!vatTaxIds.size) {
      const baseAmount = floatRound(line.taxResult.totalExcluded, {
        precisionRounding: line.currencyRounding,
      });
      const key = taxItems.length ? FIXED_CHARGE_SUBTOTAL : NONE_SUBTOTAL;
      getSubtotal(summary, key, null).taxableAmount += baseAmount;
      summary.taxableAmountTotal += baseAmount;
    }
    for (const item of taxItems) {
      const tax = taxesById.get(item.id);
      if (!tax) {
        continue;
      }
      if (tax.amountType === 'fixed') {
        // Odoo already added this charge to an affected VAT tax's base.
        if (!item.taxIds.some((id) => vatTaxIds.has(id))) {
          getSubtotal(summary, FIXED_CHARGE_SUBTOTAL, null).taxableAmount += item.amount;
          summary.taxableAmountTotal += item.amount;
        }
        continue;
      }
      const baseAmount = floatRound(item.base, { precisionRounding: line.currencyRounding });
      const subtotal = getSubtotal(summary, 'tax:' + tax.id, tax);
      subtotal.taxableAmount += baseAmount;
      subtotal.taxAmount += item.amount;
      summary.taxableAmountTotal += baseAmount;
      summary.taxTotal += item.amount;
    }
    if (options.getTaxCode) {
      for (const subtotal of summary.subtotals.values()) {
        if (subtotal.key === FIXED_CHARGE_SUBTOTAL) {
          subtotal.taxCategoryCode = 'O';
          continue;
        }
        const codes = line.usesForeignVat
          ? { code: 'S', exemptionCode: null, exemptionReason: null }
          : options.getTaxCode(subtotal.tax);
        subtotal.taxCategoryCode = codes.code;
        subtotal.exemptionCode = codes.exemptionCode;
        subtotal.exemptionReason = codes.exemptionReason;
      }
    }
  }
  if (options.aggregation) {
    return new Map([...summaries].map(([key, summary]) => [key, toTaxSummary(summary)]));
  }
  return toTaxSummary(getSummary(''));
}

/** _get_payments_summary's proportional tax amounts (pdp_flow_xml_builder.py:154-178). */
export function getPaymentSubtotals(input: {
  readonly taxSummary: TaxSummary;
  readonly partialAmount: number;
  readonly moveAmountTotal: number;
}): { readonly key: string; readonly tax: TaxLike | null; readonly taxAmount: number }[] {
  const ratio = input.moveAmountTotal ? input.partialAmount / input.moveAmountTotal : 0;
  return input.taxSummary.subtotals.map((subtotal) => ({
    key: subtotal.key,
    tax: subtotal.key === FIXED_CHARGE_SUBTOTAL ? null : subtotal.tax,
    taxAmount: (subtotal.taxAmount + subtotal.taxableAmount) * ratio,
  }));
}

/**
 * _get_b2c_transaction_nodes' OSS conversion (pdp_flow_xml_builder.py:232-270):
 * fixed charges join the zero-rate subtotal and OSS bases move to it while
 * their VAT leaves the tax total.
 */
export function convertOssToFlow10(summary: TaxSummary): TaxSummary {
  const subtotals = new Map(summary.subtotals.map((subtotal) => [subtotal.key, { ...subtotal }]));
  let taxTotal = summary.taxTotal;
  const fixed = subtotals.get(FIXED_CHARGE_SUBTOTAL);
  if (fixed) {
    subtotals.delete(FIXED_CHARGE_SUBTOTAL);
    const none = subtotals.get(NONE_SUBTOTAL) ?? {
      key: NONE_SUBTOTAL,
      tax: null,
      taxableAmount: 0,
      taxAmount: 0,
      taxCategoryCode: null,
      exemptionReason: null,
      exemptionCode: null,
    };
    none.taxableAmount += fixed.taxableAmount;
    subtotals.set(NONE_SUBTOTAL, none);
  }
  for (const [key, subtotal] of [...subtotals]) {
    if (!subtotal.tax || !subtotal.tax.isOss) {
      continue;
    }
    subtotals.delete(key);
    const none = subtotals.get(NONE_SUBTOTAL) ?? {
      key: NONE_SUBTOTAL,
      tax: null,
      taxableAmount: 0,
      taxAmount: 0,
      taxCategoryCode: null,
      exemptionReason: null,
      exemptionCode: null,
    };
    none.taxableAmount += subtotal.taxableAmount;
    subtotals.set(NONE_SUBTOTAL, none);
    taxTotal -= subtotal.taxAmount;
  }
  return {
    taxableAmountTotal: summary.taxableAmountTotal,
    taxTotal,
    subtotals: [...subtotals.values()],
  };
}

/** _is_line_for_payment_reporting (pdp_flow_xml_builder.py:557-560). */
export function isLineForPaymentReporting(taxExigibilities: readonly (string | null)[]): boolean {
  return taxExigibilities.includes('on_payment');
}
