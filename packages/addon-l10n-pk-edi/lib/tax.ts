// Per-line tax aggregation of the FBR payload.
// Source: odoo-old/addons/l10n_pk_edi/models/account_move.py and
// odoo-old/addons/l10n_pk_edi/models/account_tax.py at Odoo 20 commit 67611077d3ee.
// The tax math itself is pkg-tax's; this module only groups its details the way
// the FBR payload reads them.

import { prepareProductBaseLine, type ProductBaseLineInput } from '@odoo/addon-account';
import { computeBaseLinesTaxDetails, type CompanyInput } from '@odoo/pkg-tax';

/** The three FBR buckets _l10n_pk_edi_total_tax_group selects. */
export type PkTaxGroup = 'sales_tax_total' | 'further_tax_total' | 'withholding_tax_total';

export interface PkTaxFlags {
  /** `is_withholding_tax` (l10n_account_withholding_tax). */
  readonly isWithholdingTax?: boolean;
  /** `l10n_pk_is_further_tax` (l10n_pk), a field of account.tax. */
  readonly isFurtherTax?: boolean;
}

/**
 * _l10n_pk_edi_total_tax_group (models/account_tax.py:7-13): withholding wins
 * over further tax, everything else is ordinary sales tax.
 */
export function pkTotalTaxGroup(tax: PkTaxFlags): PkTaxGroup {
  if (tax.isWithholdingTax) {
    return 'withholding_tax_total';
  }
  if (tax.isFurtherTax) {
    return 'further_tax_total';
  }
  return 'sales_tax_total';
}

/** One tax detail: the tax's rate and flags plus the amount pkg-tax computed. */
export interface PkTaxDetail {
  readonly tax: {
    readonly id: number;
    /** `account.tax.amount`, the rate FBR lists. */
    readonly amount: number;
    readonly isWithholdingTax?: boolean;
  };
  readonly taxAmount: number;
}

export interface PkTaxGroupTotals {
  rates: number[];
  amount: number;
}

/**
 * _l10n_pk_edi_tax_details_by_line (models/account_move.py:158-166): each tax
 * detail joins its bucket, appending its rate and adding its amount. A bucket
 * exists only once a tax of it appears, like the Odoo defaultdict.
 */
export function aggregatePkTaxDetails(
  taxDetails: readonly PkTaxDetail[],
  furtherTaxIds: ReadonlySet<number> = new Set(),
): Partial<Record<PkTaxGroup, PkTaxGroupTotals>> {
  const aggregated: Partial<Record<PkTaxGroup, PkTaxGroupTotals>> = {};
  for (const detail of taxDetails) {
    const group = pkTotalTaxGroup({
      isWithholdingTax: detail.tax.isWithholdingTax,
      isFurtherTax: furtherTaxIds.has(detail.tax.id),
    });
    const totals = (aggregated[group] ??= { rates: [], amount: 0.0 });
    totals.rates.push(detail.tax.amount);
    totals.amount += detail.taxAmount;
  }
  return aggregated;
}

/** _l10n_pk_edi_tax_values' return values (models/account_move.py:171-176). */
export interface PkTaxValues {
  salesTaxRates: number[];
  salesTaxTotal: number;
  furtherTaxTotal: number;
  withholdingTaxTotal: number;
}

/**
 * _l10n_pk_edi_tax_values, aggregation half (models/account_move.py:193-203):
 * the sales-tax rates stay a list so the caller can join them, every bucket's
 * amount is summed. Extra tax has no bucket and is not represented.
 */
export function pkTaxValues(grouped: Partial<Record<PkTaxGroup, PkTaxGroupTotals>>): PkTaxValues {
  const values: PkTaxValues = {
    salesTaxRates: [],
    salesTaxTotal: 0.0,
    furtherTaxTotal: 0.0,
    withholdingTaxTotal: 0.0,
  };
  for (const group of Object.keys(grouped) as PkTaxGroup[]) {
    const totals = grouped[group]!;
    if (group === 'sales_tax_total') {
      values.salesTaxRates = totals.rates;
      values.salesTaxTotal += totals.amount;
    } else if (group === 'further_tax_total') {
      values.furtherTaxTotal += totals.amount;
    } else {
      values.withholdingTaxTotal += totals.amount;
    }
  }
  return values;
}

/**
 * _l10n_pk_edi_tax_values, computation half (models/account_move.py:167-203):
 * the line is prepared as a pkg-tax product base line and its tax details are
 * computed with withholding taxes kept (the Odoo comment at :180-183 explains
 * they are forced to tax_excluded by l10n_account_withholding_tax and cannot
 * disturb the other taxes). `furtherTaxIds` supplies l10n_pk_is_further_tax,
 * which pkg-tax's TaxInput does not carry.
 */
export function computePkLineTaxValues(
  input: ProductBaseLineInput,
  company: CompanyInput,
  furtherTaxIds: ReadonlySet<number> = new Set(),
): PkTaxValues {
  const baseLine = { ...prepareProductBaseLine(input), calculateWithholdingTaxes: true };
  const [computed] = computeBaseLinesTaxDetails([baseLine], company);
  const details: PkTaxDetail[] = (computed?.taxDetails.taxesData ?? []).map((data) => ({
    tax: {
      id: data.tax.id,
      amount: data.tax.amount,
      isWithholdingTax: data.tax.isWithholdingTax,
    },
    taxAmount: data.taxAmount,
  }));
  return pkTaxValues(aggregatePkTaxDetails(details, furtherTaxIds));
}
