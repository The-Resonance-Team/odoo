// Mauritius taxes and their repartition lines (l10n_mu_account
// data/template/account.tax-mu.csv).
//
// The CSV holds 12 percent taxes (4 sale, 8 purchase; no group tax) and 48
// repartition lines: every tax row carries its first repartition line inline
// and three continuation rows follow with an empty id. Values are verbatim:
// the exact amount text ('15' or '0'), the tax use, group, tag names, account
// and fiscal-position links.
//
// Odoo defaults the CSV leaves empty are folded in by the helpers below:
//   - amount_type is 'percent' and active true;
//   - sequence is 1 (account/models/account_tax.py:115);
//   - include_base_amount is false (no column in the CSV);
//   - repartition factor_percent is 100 and line sequence 1
//     (account_tax.py:5221-5236).
// use_in_tax_closing is computed from the repartition account's internal
// group (account_tax.py:5249-5257), so it is not bundle data.
//
// Loading taxes, tags, repartition lines and alternatives is ORM work, out
// of scope; this module is the definition only.

export interface MuRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV text; an empty cell is Odoo's default '100'. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface MuTaxBundleRow {
  readonly xmlid: string;
  /** English source text of the translated name field. */
  readonly name: string;
  readonly description: string | null;
  readonly invoiceLabel: string | null;
  /** Exact CSV decimal text. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean;
  /** Odoo field default; the CSV has no sequence column. */
  readonly sequence: number;
  /** Odoo field default; the CSV has no include_base_amount column. */
  readonly includeBaseAmount: boolean;
  readonly fiscalPositionXmlids: readonly string[];
  /** account_tax_alternatives: taxes this one replaces in a fiscal position. */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly MuRepartitionBundleRow[];
}

const rep = (
  repartitionType: string,
  documentType: string,
  tagNames: readonly string[],
  accountXmlid: string | null = null,
): MuRepartitionBundleRow => ({
  repartitionType,
  documentType,
  factorPercent: '100',
  tagNames,
  accountXmlid,
});

interface MuTaxSpec {
  readonly xmlid: string;
  readonly name: string;
  readonly description: string;
  readonly invoiceLabel: string;
  readonly amount: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids?: readonly string[];
  readonly repartitionLines: readonly MuRepartitionBundleRow[];
}

const tax = (spec: MuTaxSpec): MuTaxBundleRow => ({
  amountType: 'percent',
  active: true,
  sequence: 1,
  includeBaseAmount: false,
  originalTaxXmlids: [],
  ...spec,
});

export const MU_TAXES: readonly MuTaxBundleRow[] = [
  tax({
    xmlid: 'mu_tax_sale_15',
    name: '15%',
    description: '15% Standard rate',
    invoiceLabel: '15%',
    amount: '15',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'mu_tax_group_vat_15',
    fiscalPositionXmlids: ['mu_fp_domestic'],
    repartitionLines: [
      rep('base', 'invoice', ['T1_4_value']),
      rep('tax', 'invoice', ['T1_4_vat'], 'mu_tax_received'),
      rep('base', 'refund', ['T1_4_value']),
      rep('tax', 'refund', ['T1_4_vat'], 'mu_tax_received'),
    ],
  }),
  tax({
    xmlid: 'mu_tax_sale_0',
    name: '0%',
    description: '0% Zero rated',
    invoiceLabel: '0%',
    amount: '0',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'mu_tax_group_vat_0',
    fiscalPositionXmlids: ['mu_fp_domestic'],
    repartitionLines: [
      rep('base', 'invoice', ['T1_2_value']),
      rep('tax', 'invoice', []),
      rep('base', 'refund', ['T1_2_value']),
      rep('tax', 'refund', []),
    ],
  }),
  tax({
    xmlid: 'mu_tax_sale_0_export',
    name: '0% EX',
    description: '0% Export',
    invoiceLabel: '0%',
    amount: '0',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'mu_tax_group_vat_0',
    fiscalPositionXmlids: ['mu_fp_ex'],
    originalTaxXmlids: ['mu_tax_sale_15'],
    repartitionLines: [
      rep('base', 'invoice', ['T1_1_value']),
      rep('tax', 'invoice', []),
      rep('base', 'refund', ['T1_1_value']),
      rep('tax', 'refund', []),
    ],
  }),
  tax({
    xmlid: 'mu_tax_sale_exempt',
    name: '0% Exempt',
    description: '0% Exempt',
    invoiceLabel: '0%',
    amount: '0',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'mu_tax_group_vat_0',
    fiscalPositionXmlids: ['mu_fp_domestic'],
    repartitionLines: [
      rep('base', 'invoice', ['T3_value']),
      rep('tax', 'invoice', []),
      rep('base', 'refund', ['T3_value']),
      rep('tax', 'refund', []),
    ],
  }),
  tax({
    xmlid: 'mu_tax_purchase_15',
    name: '15%',
    description: '15%',
    invoiceLabel: '15%',
    amount: '15',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'mu_tax_group_vat_15',
    fiscalPositionXmlids: ['mu_fp_domestic'],
    repartitionLines: [
      rep('base', 'invoice', ['T6_6_value']),
      rep('tax', 'invoice', ['T6_6_vat'], 'mu_tax_paid'),
      rep('base', 'refund', ['T6_6_value']),
      rep('tax', 'refund', ['T6_6_vat'], 'mu_tax_paid'),
    ],
  }),
  tax({
    xmlid: 'mu_tax_purchase_15_import',
    name: '15% EX',
    description: '15% Import',
    invoiceLabel: '15%',
    amount: '15',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'mu_tax_group_vat_15',
    fiscalPositionXmlids: ['mu_fp_ex'],
    originalTaxXmlids: ['mu_tax_purchase_15'],
    repartitionLines: [
      rep('base', 'invoice', ['T6_3_value']),
      rep('tax', 'invoice', ['T6_3_vat'], 'mu_tax_paid'),
      rep('base', 'refund', ['T6_3_value']),
      rep('tax', 'refund', ['T6_3_vat'], 'mu_tax_paid'),
    ],
  }),
  tax({
    xmlid: 'mu_tax_purchase_15_capital',
    name: '15% Capital',
    description: '15% Capital',
    invoiceLabel: '15%',
    amount: '15',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'mu_tax_group_vat_15',
    fiscalPositionXmlids: ['mu_fp_domestic'],
    repartitionLines: [
      rep('base', 'invoice', ['T6_4_value']),
      rep('tax', 'invoice', ['T6_4_vat'], 'mu_tax_paid'),
      rep('base', 'refund', ['T6_4_value']),
      rep('tax', 'refund', ['T6_4_vat'], 'mu_tax_paid'),
    ],
  }),
  tax({
    xmlid: 'mu_tax_purchase_15_import_capital',
    name: '15% EX Capital',
    description: '15% Import Capital',
    invoiceLabel: '15%',
    amount: '15',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'mu_tax_group_vat_15',
    fiscalPositionXmlids: ['mu_fp_ex'],
    originalTaxXmlids: ['mu_tax_purchase_15_capital'],
    repartitionLines: [
      rep('base', 'invoice', ['T6_1_value']),
      rep('tax', 'invoice', ['T6_1_vat'], 'mu_tax_paid'),
      rep('base', 'refund', ['T6_1_value']),
      rep('tax', 'refund', ['T6_1_vat'], 'mu_tax_paid'),
    ],
  }),
  tax({
    xmlid: 'mu_tax_purchase_0',
    name: '0%',
    description: '0% Zero rated',
    invoiceLabel: '0%',
    amount: '0',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'mu_tax_group_vat_0',
    fiscalPositionXmlids: ['mu_fp_domestic'],
    repartitionLines: [
      rep('base', 'invoice', ['T6_5_value']),
      rep('tax', 'invoice', []),
      rep('base', 'refund', ['T6_5_value']),
      rep('tax', 'refund', []),
    ],
  }),
  tax({
    xmlid: 'mu_tax_purchase_0_import',
    name: '0% EX',
    description: '0% Import',
    invoiceLabel: '0%',
    amount: '0',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'mu_tax_group_vat_0',
    fiscalPositionXmlids: ['mu_fp_ex'],
    repartitionLines: [
      rep('base', 'invoice', ['T6_2_value']),
      rep('tax', 'invoice', []),
      rep('base', 'refund', ['T6_2_value']),
      rep('tax', 'refund', []),
    ],
  }),
  tax({
    xmlid: 'mu_tax_purchase_exempt',
    name: '0% Exempt',
    description: '0% Exempt',
    invoiceLabel: '0%',
    amount: '0',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'mu_tax_group_vat_0',
    fiscalPositionXmlids: ['mu_fp_domestic'],
    repartitionLines: [
      rep('base', 'invoice', ['T8_2_value']),
      rep('tax', 'invoice', []),
      rep('base', 'refund', ['T8_2_value']),
      rep('tax', 'refund', []),
    ],
  }),
  tax({
    xmlid: 'mu_tax_purchase_import_exempt',
    name: '0% EX Exempt',
    description: '0% Import Exempt',
    invoiceLabel: '0%',
    amount: '0',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'mu_tax_group_vat_0',
    fiscalPositionXmlids: ['mu_fp_ex'],
    originalTaxXmlids: ['mu_tax_purchase_exempt'],
    repartitionLines: [
      rep('base', 'invoice', ['T8_1_value']),
      rep('tax', 'invoice', []),
      rep('base', 'refund', ['T8_1_value']),
      rep('tax', 'refund', []),
    ],
  }),
];

/**
 * Every distinct repartition tag name, in first-appearance CSV order (17
 * names, 34 tag entries). The report also reads three tags no tax creates
 * (T1_3_value, T2_vat, T12_tag); see MU_TAX_REPORT references.
 */
export const MU_TAG_NAMES: readonly string[] = [
  ...new Set(
    MU_TAXES.flatMap((taxRow) =>
      taxRow.repartitionLines.flatMap((repartitionLine) => repartitionLine.tagNames),
    ),
  ),
];
