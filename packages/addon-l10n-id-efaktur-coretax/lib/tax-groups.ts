// Indonesian tax-group references and the e-Faktur tax-group validation.
// Source: odoo-old/addons/l10n_id_efaktur_coretax/models/account_move.py:217-283
// (_validate_tax_groups); the tax groups themselves come from
// odoo-old/addons/l10n_id/data/template/account.tax.group-id.csv.

/**
 * The chart-template xmlids the addon resolves with `ChartTemplate.ref`.
 * They are used here as opaque group keys: a caller maps its own ids to these
 * names (or passes tax groups whose id is the xmlid).
 */
export const TAX_GROUP = {
  default: 'default_tax_group',
  nonLuxuryGoods: 'l10n_id_tax_group_non_luxury_goods',
  luxuryGoods: 'l10n_id_tax_group_luxury_goods',
  zeroRated: 'l10n_id_tax_group_0',
  exempt: 'l10n_id_tax_group_exempt',
  stlg: 'l10n_id_tax_group_stlg',
  vatCollector: 'l10n_id_tax_group_vat_collector',
} as const;

/** Groups counted as PPN by `_validate_tax_groups` (STLG is counted apart). */
export const PPN_TAX_GROUP_IDS: ReadonlySet<string> = new Set([
  TAX_GROUP.default,
  TAX_GROUP.nonLuxuryGoods,
  TAX_GROUP.luxuryGoods,
  TAX_GROUP.zeroRated,
  TAX_GROUP.exempt,
  TAX_GROUP.vatCollector,
]);

/** Groups counted as PPN by the line payload builder, which also includes STLG. */
export const LINE_PPN_TAX_GROUP_IDS: ReadonlySet<string> = new Set([
  ...PPN_TAX_GROUP_IDS,
  TAX_GROUP.stlg,
]);

/** Zero-rated and exempt groups: rejected for transaction codes 01-06, 09 and 10. */
export const ZERO_TAX_GROUP_IDS: ReadonlySet<string> = new Set([
  TAX_GROUP.zeroRated,
  TAX_GROUP.exempt,
]);

/** One tax as the validators need it: its rate and its tax group. */
export interface EfakturTax {
  readonly amount: number;
  readonly taxGroupId: string | null;
}

/** One invoice line: Odoo's `display_type` and the product display name. */
export interface EfakturTaxGroupLine {
  readonly displayType: string;
  readonly productDisplayName: string;
  readonly taxes: readonly EfakturTax[];
}

/** The invoice fields `_validate_tax_groups` reads. */
export interface EfakturTaxGroupInvoice {
  readonly name: string | null;
  readonly kodeTransaksi: string | null;
  readonly lines: readonly EfakturTaxGroupLine[];
}

// Transaction codes that allow PPN/STLG taxes (account_move.py:220-221).
const ALLOWED_CODES: ReadonlySet<string> = new Set([
  '01',
  '02',
  '03',
  '04',
  '05',
  '06',
  '09',
  '10',
]);
// Transaction codes whose lines must all carry 0% taxes (account_move.py:221).
const MUST_BE_ZERO_CODES: ReadonlySet<string> = new Set(['07', '08']);

function lineTaxGroups(line: EfakturTaxGroupLine): Set<string> {
  const groups = new Set<string>();
  for (const tax of line.taxes) {
    if (tax.taxGroupId !== null) groups.add(tax.taxGroupId);
  }
  return groups;
}

/**
 * `_validate_tax_groups` (account_move.py:217-283) for one invoice: returns
 * Odoo's English error messages in the same order, without the leading
 * "Unable to download E-faktur" line. The chart-template groups are assumed to
 * resolve, as they do when l10n_id is installed.
 */
export function validateTaxGroups(invoice: EfakturTaxGroupInvoice): string[] {
  const errors: string[] = [];
  const name = invoice.name ?? '';
  const productLines = invoice.lines.filter((line) => line.displayType === 'product');

  const taxGroups = new Set<string>();
  for (const line of productLines) {
    for (const group of lineTaxGroups(line)) taxGroups.add(group);
  }
  const ppnTaxGroups = [...taxGroups].filter((group) => PPN_TAX_GROUP_IDS.has(group));
  const stlgTaxGroups = [...taxGroups].filter((group) => group === TAX_GROUP.stlg);

  if (ppnTaxGroups.length > 1) {
    errors.push(`Invoice ${name}: can only have one PPN tax group (excluding STLG).`);
  }
  if (stlgTaxGroups.length > 1) {
    errors.push(`Invoice ${name}: can only have one STLG group.`);
  }
  if (ppnTaxGroups.length === 0 && stlgTaxGroups.length === 0) {
    errors.push(`Invoice ${name}: need to have at least one PPN or STLG tax group.`);
  }

  const kode = invoice.kodeTransaksi;
  if (kode !== null && ALLOWED_CODES.has(kode)) {
    for (const line of productLines) {
      const groups = lineTaxGroups(line);
      const hasLuxury = groups.has(TAX_GROUP.luxuryGoods);
      const hasNonLuxury = groups.has(TAX_GROUP.nonLuxuryGoods);
      const hasStlg = groups.has(TAX_GROUP.stlg);
      if (hasLuxury && hasNonLuxury) {
        errors.push(
          `Invoice ${name}: line '${line.productDisplayName}' contains both Luxury-Goods and Non-Luxury-Goods taxes.`,
        );
      }
      if (hasNonLuxury && hasStlg) {
        errors.push(
          `Invoice ${name}: line '${line.productDisplayName}' contains both Non-Luxury-Goods and STLG taxes.`,
        );
      }
      if (hasStlg && !hasLuxury) {
        errors.push(
          `Invoice ${name}: line '${line.productDisplayName}' has STLG tax but missing the required Luxury-Goods tax.`,
        );
      }
      for (const tax of line.taxes) {
        const zeroGroup = tax.taxGroupId !== null && ZERO_TAX_GROUP_IDS.has(tax.taxGroupId);
        if (tax.amount === 0 || zeroGroup) {
          errors.push(
            `Invoice ${name}: transaction code ${kode} does not allow 0% (Zero-rated or Exempt) taxes.`,
          );
        }
      }
    }
  } else if (kode !== null && MUST_BE_ZERO_CODES.has(kode)) {
    for (const line of productLines) {
      for (const tax of line.taxes) {
        if (tax.amount !== 0) {
          errors.push(`Invoice ${name}: transaction code ${kode} must always have tax amount 0%.`);
        }
      }
    }
  }

  return errors;
}
