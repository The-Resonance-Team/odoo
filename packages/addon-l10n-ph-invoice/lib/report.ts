import { roundCurrency } from '@odoo/pkg-currency';

import { privilegeLabel } from './privilege';

/**
 * BIR CAS invoice report values with discount privileges.
 *
 * Port of `_l10n_ph_cas_get_invoice_report_values`
 * (l10n_ph_invoice/models/account_move.py:32-68), which extends the same method
 * of the parent localization (l10n_ph/models/account_move.py:33-76).
 *
 * The base values are an input: the parent method belongs to addon-l10n-ph,
 * which owns the tax-group totals and the invoice category. This module only
 * adds what the privilege addon changes.
 */

/** The four tax groups the BIR CAS invoice needs. */
export type CasTaxGroupKey = 'vatable' | 'zero_rated' | 'vat_exempt' | 'percentage_tax';

export type CasCategory = 'non_vat' | 'vat_exempt' | 'zero_rated' | 'mixed';

/** The dict returned by the parent `_l10n_ph_cas_get_invoice_report_values`. */
export interface CasInvoiceValues {
  readonly vatable_base: number;
  readonly vatable_tax: number;
  readonly zero_rated_base: number;
  readonly vat_exempt_base: number;
  readonly percentage_tax_base: number;
  readonly withholding_tax: number;
  readonly category: CasCategory;
  readonly has_vat: boolean;
}

/** One privileged invoice line as the report override reads it. */
export interface CasPrivilegeLine {
  /**
   * `line.tax_ids.flatten_taxes_hierarchy().tax_group_id` ids, one entry per
   * flattened tax (duplicates kept, like the recordset iteration).
   */
  readonly taxGroupIds: readonly (number | null | false)[];
  /** `line.l10n_ph_special_discount_amount`. */
  readonly specialDiscountAmount: number;
  readonly privilege: {
    readonly discountType: string;
    readonly name: string;
  };
}

export interface CasInvoiceReportInput {
  /** Values from the parent localization method. */
  readonly base: CasInvoiceValues;
  /** `_l10n_ph_cas_get_tax_groups()`; false is an unresolved xmlid. */
  readonly taxGroupIds: Readonly<Record<CasTaxGroupKey, number | null | false>>;
  readonly privilegeLines: readonly CasPrivilegeLine[];
  /** `move.currency_id.rounding`. */
  readonly currencyRounding: number;
}

export interface CasInvoiceReportValues extends CasInvoiceValues {
  readonly privilege_label: string;
  readonly privilege_discount: number;
}

/**
 * `_l10n_ph_cas_get_invoice_report_values` override (account_move.py:32-68):
 * the special discount is added back to the sales breakdown of every group
 * except VATable (whose VAT is already computed on the discounted amount), the
 * privilege names are joined for the ID/signature labels, and the total
 * discount is rounded in the invoice currency.
 */
export function casInvoiceReportValues(input: CasInvoiceReportInput): CasInvoiceReportValues {
  const values = { ...input.base };
  type BaseKey = 'zero_rated_base' | 'vat_exempt_base' | 'percentage_tax_base';
  const baseKeysByGroupId = new Map<number, BaseKey>();
  for (const key of ['zero_rated', 'vat_exempt', 'percentage_tax'] as const) {
    const groupId = input.taxGroupIds[key];
    if (groupId) baseKeysByGroupId.set(groupId, `${key}_base`);
  }

  for (const line of input.privilegeLines) {
    for (const groupId of line.taxGroupIds) {
      if (!groupId) continue;
      const baseKey = baseKeysByGroupId.get(groupId);
      if (baseKey) values[baseKey] += line.specialDiscountAmount;
    }
  }

  const labels: string[] = [];
  for (const line of input.privilegeLines) {
    const label = privilegeLabel(line.privilege);
    if (!labels.includes(label)) labels.push(label);
  }

  return {
    ...values,
    privilege_label: labels.join('/'),
    privilege_discount: roundCurrency(
      input.privilegeLines.reduce((sum, line) => sum + line.specialDiscountAmount, 0),
      input.currencyRounding,
    ),
  };
}
