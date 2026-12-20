// The Belgium VAT-disabled toggle, as a pure plan.
//
// Source: odoo-old/addons/l10n_be/models/res_company.py:21-67
// (Odoo 20 @ 67611077d3ee). The inverse creates/finds chart-template records
// and writes them; those ORM steps stay with the caller. Here the company
// flags go in and the values Odoo would write come out.

/** _get_default_vat_disabled_tax: the non-deductible 0% sale tax. */
export const BE_VAT_DISABLED_DEFAULT_TAX_XMLID = 'attn_VAT-OUT-00-NA-S';

/** The "Not Subject to VAT" fiscal position toggled with the flag. */
export const BE_NO_SUBJECT_TO_VAT_FISCAL_POSITION_XMLID = 'fiscal_position_template_7';

/** The four purchase taxes the toggle activates, one per VAT rate. */
export const BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS = {
  21: 'attn_VAT-IN-21-ND',
  12: 'attn_VAT-IN-12-ND',
  6: 'attn_VAT-IN-06-ND',
  0: 'attn_VAT-IN-00-ND',
} as const;

export type BeVatDisabledTaxAmount = keyof typeof BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS;

export interface BeVatDisabledCompany {
  readonly vatDisabledAvailable: boolean;
  /** account_fiscal_country_id.code. */
  readonly fiscalCountryCode: string | null;
  readonly chartTemplate: string | null;
  readonly vatDisabled: boolean;
}

/**
 * _get_default_vat_disabled_tax (res_company.py:21-25): a Belgian fiscal
 * country returns the 0% non-deductible sale tax, anything else defers to the
 * base implementation (null here).
 */
export function beDefaultVatDisabledTaxXmlid(fiscalCountryCode: string | null): string | null {
  return fiscalCountryCode === 'BE' ? BE_VAT_DISABLED_DEFAULT_TAX_XMLID : null;
}

/** The _inverse_vat_disabled filter (res_company.py:29). */
export function beVatDisabledApplies(company: BeVatDisabledCompany): boolean {
  return (
    company.vatDisabledAvailable &&
    company.fiscalCountryCode === 'BE' &&
    company.chartTemplate !== null
  );
}

export interface BeTaxAmountRow {
  readonly id: bigint;
  readonly amount: number;
  /** The template xmlid when known; the four ND taxes are recognized by it. */
  readonly xmlid?: string | null;
}

export interface BeVatDisabledTaxReplacement {
  readonly amount: BeVatDisabledTaxAmount;
  readonly taxXmlid: string;
  /** Ids Odoo assigns to original_tax_ids (an empty list when none match). */
  readonly originalTaxIds: readonly bigint[];
}

/**
 * The _read_group of res_company.py:50-60: purchase taxes grouped by amount
 * 21/12/6/0, excluding the four ND taxes themselves. Odoo assigns the group of
 * each amount to that amount's ND tax, empty when the group is absent.
 */
export function beVatDisabledTaxReplacements(
  taxes: readonly BeTaxAmountRow[],
): readonly BeVatDisabledTaxReplacement[] {
  const ndXmlids: ReadonlySet<string> = new Set(Object.values(BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS));
  const excluded = new Set(
    taxes.filter((tax) => tax.xmlid != null && ndXmlids.has(tax.xmlid)).map((tax) => tax.id),
  );
  const amounts = Object.keys(BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS)
    .map(Number)
    .sort((a, b) => b - a) as BeVatDisabledTaxAmount[];
  return amounts.map((amount) => ({
    amount,
    taxXmlid: BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS[amount],
    originalTaxIds: taxes
      .filter((tax) => tax.amount === amount && !excluded.has(tax.id))
      .map((tax) => tax.id),
  }));
}

export interface BeVatDisabledChartData {
  /** res.company.account_purchase_tax_id of the chart data. */
  readonly defaultPurchaseTaxXmlid: string;
  /** res.company.account_purchase_receipt_fiscal_position_id of the chart data. */
  readonly defaultPurchaseReceiptFiscalPositionXmlid: string;
}

export interface BeVatDisabledPlan {
  readonly noSubjectToVatFiscalPosition: {
    readonly xmlid: string;
    readonly active: boolean;
    readonly taxIdsActive: boolean;
  };
  /** Every other fiscal position (active_test off) gets this active value. */
  readonly otherFiscalPositionsActive: boolean;
  readonly purchaseTaxReplacements: readonly BeVatDisabledTaxReplacement[];
  readonly purchaseReceiptFiscalPositionXmlid: string;
  readonly purchaseTaxXmlid: string;
  /** The four ND purchase taxes get this active value. */
  readonly vatDisabledPurchaseTaxesActive: boolean;
}

/**
 * _inverse_vat_disabled (res_company.py:27-67) for one company: null when the
 * filter excludes it. Odoo toggles the fiscal positions, assigns the
 * original_tax_ids groups, and picks the purchase receipt position and
 * default purchase tax by the flag. The chart-template records must already
 * exist (the caller resolves the xmlids).
 */
export function beVatDisabledPlan(
  company: BeVatDisabledCompany,
  taxes: readonly BeTaxAmountRow[],
  chart: BeVatDisabledChartData,
): BeVatDisabledPlan | null {
  if (!beVatDisabledApplies(company)) return null;
  const disabled = company.vatDisabled;
  return {
    noSubjectToVatFiscalPosition: {
      xmlid: BE_NO_SUBJECT_TO_VAT_FISCAL_POSITION_XMLID,
      active: disabled,
      taxIdsActive: disabled,
    },
    otherFiscalPositionsActive: !disabled,
    purchaseTaxReplacements: beVatDisabledTaxReplacements(taxes),
    purchaseReceiptFiscalPositionXmlid: disabled
      ? BE_NO_SUBJECT_TO_VAT_FISCAL_POSITION_XMLID
      : chart.defaultPurchaseReceiptFiscalPositionXmlid,
    purchaseTaxXmlid: disabled
      ? BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS[21]
      : chart.defaultPurchaseTaxXmlid,
    vatDisabledPurchaseTaxesActive: disabled,
  };
}
