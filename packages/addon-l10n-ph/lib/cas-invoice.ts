/**
 * BIR CAS invoice decisions, pure.
 *
 * Source: l10n_ph/models/account_move.py:9-76 and the QWeb usage in
 * l10n_ph/views/report_invoice.xml (report selection at :123-129).
 */

/** The four tax groups the BIR CAS invoice needs (_l10n_ph_cas_get_tax_groups). */
export type PhCasTaxGroupKey = 'vatable' | 'zero_rated' | 'vat_exempt' | 'percentage_tax';

/** XML ids resolved by _l10n_ph_cas_get_tax_groups (account_move.py:19-31). */
export const PH_CAS_TAX_GROUP_XMLIDS: Readonly<Record<PhCasTaxGroupKey, string>> = {
  vatable: 'l10n_ph_tax_group_vatable',
  zero_rated: 'l10n_ph_tax_group_zero_rated',
  vat_exempt: 'l10n_ph_tax_group_vat_exempt',
  percentage_tax: 'l10n_ph_tax_group_percentage_tax',
};

/**
 * _l10n_ph_cas_get_tax_groups: a missing xmlid resolves to the empty
 * account.tax.group recordset, whose id is False, exactly like Odoo.
 */
export function phCasTaxGroupIds(
  resolve: (xmlid: string) => number | false,
): Readonly<Record<PhCasTaxGroupKey, number | false>> {
  const ids = {} as Record<PhCasTaxGroupKey, number | false>;
  for (const key of Object.keys(PH_CAS_TAX_GROUP_XMLIDS) as PhCasTaxGroupKey[]) {
    ids[key] = resolve(PH_CAS_TAX_GROUP_XMLIDS[key]);
  }
  return ids;
}

/** One tax group row of tax_totals['subtotals'][n]['tax_groups']. */
export interface PhTaxGroupTotals {
  readonly id: number | false;
  readonly base_amount_currency: number;
  readonly display_base_amount_currency: number | false;
  readonly tax_amount_currency: number;
}

export interface PhTaxSubtotal {
  readonly tax_groups: readonly PhTaxGroupTotals[];
}

/** The part of account.move.tax_totals the CAS report reads. */
export interface PhTaxTotals {
  readonly subtotals: readonly PhTaxSubtotal[];
}

export type PhCasCategory = 'non_vat' | 'vat_exempt' | 'zero_rated' | 'mixed';

/** The dict _l10n_ph_cas_get_invoice_report_values returns (Odoo key names). */
export interface PhCasInvoiceValues {
  readonly vatable_base: number;
  readonly vatable_tax: number;
  readonly zero_rated_base: number;
  readonly vat_exempt_base: number;
  readonly percentage_tax_base: number;
  readonly withholding_tax: number;
  readonly category: PhCasCategory;
  readonly has_vat: boolean;
}

export interface PhCasInvoiceInput {
  /** account.move.tax_totals; null/undefined behaves like Odoo's `or {}`. */
  readonly taxTotals: PhTaxTotals | null | undefined;
  readonly taxGroupIds: Readonly<Record<PhCasTaxGroupKey, number | false>>;
  /** res.company.l10n_ph_is_vat_registered. */
  readonly isVatRegistered: boolean;
  /** account.move.withholding_total_amount_currency. */
  readonly withholdingTotalAmountCurrency: number;
}

/**
 * _l10n_ph_cas_get_invoice_report_values (account_move.py:33-76): sums each
 * subtotal by tax group and classifies the invoice from the groups present.
 * A percentage tax group contributes its base but is not "present": Odoo's
 * set only records vatable, zero-rated and VAT-exempt.
 */
export function phCasInvoiceValues(input: PhCasInvoiceInput): PhCasInvoiceValues {
  const groupIds = input.taxGroupIds;
  const values = {
    vatable_base: 0,
    vatable_tax: 0,
    zero_rated_base: 0,
    vat_exempt_base: 0,
    percentage_tax_base: 0,
    withholding_tax: input.withholdingTotalAmountCurrency,
  };
  const present = new Set<PhCasTaxGroupKey>();

  for (const subtotal of input.taxTotals?.subtotals ?? []) {
    for (const taxGroup of subtotal.tax_groups) {
      const baseAmount =
        taxGroup.display_base_amount_currency === false
          ? taxGroup.base_amount_currency
          : taxGroup.display_base_amount_currency;
      if (taxGroup.id === groupIds.vatable) {
        present.add('vatable');
        values.vatable_base += baseAmount;
        values.vatable_tax += taxGroup.tax_amount_currency;
      } else if (taxGroup.id === groupIds.zero_rated) {
        present.add('zero_rated');
        values.zero_rated_base += baseAmount;
      } else if (taxGroup.id === groupIds.vat_exempt) {
        present.add('vat_exempt');
        values.vat_exempt_base += baseAmount;
      } else if (taxGroup.id === groupIds.percentage_tax) {
        values.percentage_tax_base += baseAmount;
      }
    }
  }

  let category: PhCasCategory;
  if (!input.isVatRegistered) {
    category = 'non_vat';
  } else if (present.size > 0 && subsetOf(present, ['vat_exempt'])) {
    category = 'vat_exempt';
  } else if (present.size > 0 && subsetOf(present, ['zero_rated'])) {
    category = 'zero_rated';
  } else {
    category = 'mixed';
  }

  return { ...values, category, has_vat: present.has('vatable') };
}

function subsetOf(
  present: ReadonlySet<PhCasTaxGroupKey>,
  allowed: readonly PhCasTaxGroupKey[],
): boolean {
  return [...present].every((key) => allowed.includes(key));
}

/** Report chosen by _get_name_invoice_report (account_move.py:9-17). */
export const PH_CAS_INVOICE_REPORT = 'l10n_ph.report_invoice_document';

export interface PhInvoiceReportInput {
  readonly moveType: string;
  /** company_id.account_fiscal_country_id.code. */
  readonly fiscalCountryCode: string | null | undefined;
  readonly taxGroupIds: Readonly<Record<PhCasTaxGroupKey, number | false>>;
}

/**
 * _get_name_invoice_report: the CAS invoice report for a PH customer invoice
 * when all four CAS tax groups resolve. Returns null when Odoo defers to
 * super(), so the caller keeps its standard report.
 */
export function phInvoiceReportName(input: PhInvoiceReportInput): string | null {
  if (input.moveType !== 'out_invoice' || input.fiscalCountryCode !== 'PH') return null;
  if (!Object.values(input.taxGroupIds).every(Boolean)) return null;
  return PH_CAS_INVOICE_REPORT;
}
