/**
 * Pure behavior of the l10n_ke.item.code model and the KRA-item-code widgets.
 *
 * Odoo Char fields hold False when empty; the helpers here take `string | false`
 * where Odoo would and render it the way Python's f-string does.
 */

/** Odoo selection value of `tax_rate`. */
export type KeItemTaxRate = 'C' | 'E' | 'B' | 'A' | 'D';

export interface KeItemTaxRateOption {
  readonly value: KeItemTaxRate;
  readonly label: string;
}

/**
 * `tax_rate` selection, in source order.
 * Source: addons/l10n_ke/models/l10n_ke_item_code.py:14-20.
 */
export const KE_ITEM_TAX_RATES: readonly KeItemTaxRateOption[] = [
  { value: 'C', label: 'Zero Rated' },
  { value: 'E', label: 'Exempted' },
  { value: 'B', label: 'Taxable at 8%' },
  { value: 'A', label: 'Taxable at 16%' },
  { value: 'D', label: 'Special Category' },
];

/** The five selection values, for membership checks. */
export const KE_ITEM_TAX_RATE_VALUES: readonly KeItemTaxRate[] = KE_ITEM_TAX_RATES.map(
  (option) => option.value,
);

/**
 * `_rec_names_search`: fields the name search reads.
 * Source: addons/l10n_ke/models/l10n_ke_item_code.py:10.
 */
export const KE_ITEM_CODE_SEARCH_FIELDS = ['code', 'description'] as const;

/** A domain term in Odoo's list syntax. */
export type KeDomainTerm = readonly [
  field: string,
  operator: string,
  value: string | false | readonly (string | false)[],
];

export type KeItemCodeDomain = readonly KeDomainTerm[];

export interface KeItemCodeFilter {
  readonly name: string;
  readonly label: string;
  readonly domain: KeItemCodeDomain;
}

/**
 * Search-view filters, in source order.
 * Source: addons/l10n_ke/views/l10n_ke_item_code_views.xml:22-24.
 */
export const KE_ITEM_CODE_FILTERS: readonly KeItemCodeFilter[] = [
  { name: 'type_exempted', label: 'Exempted', domain: [['tax_rate', '=', 'E']] },
  { name: 'type_zero_rated', label: 'Zero Rated', domain: [['tax_rate', '=', 'C']] },
  { name: 'type_eight_rated', label: 'Taxable at 8%', domain: [['tax_rate', '=', 'B']] },
];

/**
 * Search-view "By Tax Rate" grouping context.
 * Source: addons/l10n_ke/views/l10n_ke_item_code_views.xml:25.
 */
export const KE_ITEM_CODE_GROUP_BY_CONTEXT: Readonly<Record<string, string>> = {
  group_by: 'tax_rate',
};

/**
 * Display name: `f'{code} {description}'`.
 * Source: addons/l10n_ke/models/l10n_ke_item_code.py:22-25.
 */
export function keItemCodeDisplayName(code: string | false, description: string | false): string {
  return `${pythonText(code)} ${pythonText(description)}`;
}

/**
 * KRA-item-code field domain on account.tax:
 * `[] if amount_type != 'percent' else [('tax_rate', 'in', [...])]`.
 * Source: addons/l10n_ke/views/account_tax_views.xml:22.
 *
 * The amount branches compare Odoo float amounts exactly: 0, 8 and 16 select
 * the matching rate codes, and any other amount selects rows whose tax_rate is
 * unset (`False`).
 */
export function keItemCodeTaxRateDomain(amountType: string, amount: number): KeItemCodeDomain {
  if (amountType !== 'percent') return [];
  const rates: readonly (KeItemTaxRate | false)[] =
    amount === 0 ? ['C', 'E', 'D'] : amount === 8 ? ['B'] : amount === 16 ? ['A'] : [false];
  return [['tax_rate', 'in', rates]];
}

/**
 * The item-code field is visible when `country_code == 'KE'`.
 * Source: addons/l10n_ke/views/account_tax_views.xml:23.
 */
export function keShowItemCodeField(countryCode: string | null): boolean {
  return countryCode === 'KE';
}

/** Python f-string rendering of an Odoo Char value (False when empty). */
function pythonText(value: string | false): string {
  return value === false ? 'False' : value;
}
