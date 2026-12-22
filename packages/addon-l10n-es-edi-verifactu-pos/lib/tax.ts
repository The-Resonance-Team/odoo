// Tax hierarchy and Spanish tax applicability helpers used by the POS record values.
import type { TaxLike } from './types';

/**
 * `l10n_es_type` values that count as a "main" tax for applicability
 * (l10n_es/models/account_tax.py:85-86, `_l10n_es_get_main_tax_types`).
 */
export const MAIN_TAX_TYPES: readonly string[] = [
  'exento',
  'sujeto',
  'sujeto_agricultura',
  'sujeto_isp',
  'no_sujeto',
  'no_sujeto_loc',
  'no_deducible',
];

function sortKey(tax: TaxLike): [number, number | string] {
  return [tax.sequence ?? 0, tax.id];
}

function compareTaxes(left: TaxLike, right: TaxLike): number {
  const [leftSequence, leftId] = sortKey(left);
  const [rightSequence, rightId] = sortKey(right);
  if (leftSequence !== rightSequence) return leftSequence - rightSequence;
  if (typeof leftId === 'number' && typeof rightId === 'number') return leftId - rightId;
  return String(leftId).localeCompare(String(rightId));
}

/**
 * `flatten_taxes_hierarchy` (account/models/account_tax.py:4863-4864 and
 * `_flatten_taxes_and_sort_them` at 877-903): taxes sorted by `(sequence, id)`, a group tax
 * replaced by its children (also sorted), duplicates removed by id as Odoo's recordset
 * union does. The hierarchy is flattened one level, exactly like Odoo.
 */
export function flattenTaxesHierarchy(taxes: readonly TaxLike[]): TaxLike[] {
  const flattened: TaxLike[] = [];
  const seen = new Set<string>();
  const append = (tax: TaxLike): void => {
    const key = String(tax.id);
    if (seen.has(key)) return;
    seen.add(key);
    flattened.push(tax);
  };
  for (const tax of [...taxes].sort(compareTaxes)) {
    if (tax.amountType === 'group') {
      for (const child of [...(tax.childrenTaxIds ?? [])].sort(compareTaxes)) append(child);
    } else {
      append(tax);
    }
  }
  return flattened;
}

/**
 * `_l10n_es_get_applicability` (l10n_es/models/account_tax.py:88-96): the applicability of
 * the first main tax, or `False` (here `null`) when there is no main tax or it is unset.
 */
export function taxApplicability(taxes: readonly TaxLike[]): string | null {
  const mainTax = taxes.find((tax) => MAIN_TAX_TYPES.includes(tax.l10nEsType ?? ''));
  return mainTax?.l10nEsApplicability ?? null;
}

/**
 * `_l10n_es_edi_verifactu_get_tax_applicability` (l10n_es_edi_verifactu_pos/models/pos_order.py:97-108),
 * with the Veri*Factu override that falls back to `'05'` ("Other")
 * (l10n_es_edi_verifactu/models/account_tax.py:42-50): no applicability without Veri*Factu,
 * otherwise the applicability of the flattened line taxes. Odoo returns `False` when not
 * required; the port returns `null`.
 */
export function posTaxApplicability(input: {
  readonly verifactuRequired: boolean;
  readonly lineTaxes: readonly TaxLike[];
}): string | null {
  if (!input.verifactuRequired) return null;
  const taxes = flattenTaxesHierarchy(input.lineTaxes);
  return taxApplicability(taxes) ?? '05';
}
