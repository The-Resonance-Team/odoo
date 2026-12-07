// ADR 0012 company-selectable tax options: the typed catalog of the Odoo method
// overrides that become options. Odoo enables an override by installing an addon;
// this rewrite has no runtime method override, so each behavior is one entry here,
// enabled per company (the policy table is addon-l10n side; see docs/diff/tax.md).
//
// With no option enabled the computation equals Odoo core `account`. The catalog's
// declared order IS the application order: `validateOptionSet` returns the enabled
// ids in it, so two callers listing the same options differently get the same result.
//
// Adding an option requires a catalog entry AND a differential test; a test in
// pkg-tax lists the catalog entries that have no vector yet, so the gap is visible
// rather than assumed.

/** One migrated Odoo override. */
export type TaxOptionId =
  | 'withholding-taxes-excluded-from-totals'
  | 'us-keep-zero-tax-lines'
  | 'ar-keep-zero-withholding-lines'
  | 'pt-included-rounding';

/** The computation stage an option plugs into (the hooks of lib/hooks.ts). */
export type TaxOptionSeam = 'line-filter' | 'grouping-key' | 'rounding-mode';

export interface TaxOptionDefinition {
  readonly id: TaxOptionId;
  readonly description: string;
  readonly seam: TaxOptionSeam;
  /**
   * ISO country codes of the localizations that enable it by default when they
   * load. Empty: the option belongs to an addon with no country (the shared
   * withholding addon), so no country localization enables it.
   */
  readonly defaultFor: readonly string[];
  /** Options that cannot be enabled together with this one. */
  readonly excludes: readonly TaxOptionId[];
  /** The Odoo addon and hook lines this option migrates. */
  readonly odooSource: string;
}

/**
 * The catalog in application order. Country-specific options exclude each other:
 * a company has one fiscal country (`account_fiscal_country_id` is a single
 * many2one), so its rounding and zero-line rules cannot come from two countries.
 */
export const TAX_OPTION_CATALOG: readonly TaxOptionDefinition[] = [
  {
    id: 'withholding-taxes-excluded-from-totals',
    description: 'Withholding taxes do not affect the totals unless the base line asks for them.',
    seam: 'line-filter',
    defaultFor: [],
    excludes: [],
    odooSource:
      'l10n_account_withholding_tax/models/account_tax.py:74-82 (_add_tax_details_in_base_line: filter_tax_function unless calculate_withholding_taxes)',
  },
  {
    id: 'us-keep-zero-tax-lines',
    description: 'Keep zero-amount tax lines on the United States tax report.',
    seam: 'grouping-key',
    defaultFor: ['US'],
    excludes: ['ar-keep-zero-withholding-lines', 'pt-included-rounding'],
    odooSource:
      'l10n_us_account/models/account_tax.py:88-98 (_prepare_base_line_tax_repartition_grouping_key: __keep_zero_line)',
  },
  {
    id: 'ar-keep-zero-withholding-lines',
    description: 'Keep zero-amount withholding lines so they can be edited later.',
    seam: 'grouping-key',
    defaultFor: ['AR'],
    excludes: ['us-keep-zero-tax-lines', 'pt-included-rounding'],
    odooSource:
      'l10n_ar_withholding/models/account_tax.py:79-89 (_prepare_base_line_tax_repartition_grouping_key: __keep_zero_line)',
  },
  {
    id: 'pt-included-rounding',
    description: 'Round Portugal taxes as price-included.',
    seam: 'rounding-mode',
    defaultFor: ['PT'],
    excludes: ['us-keep-zero-tax-lines', 'ar-keep-zero-withholding-lines'],
    odooSource:
      'l10n_pt/models/account_tax.py:8,16 (_round_tax_details_tax_amounts and _round_tax_details_base_lines force mode="included")',
  },
];

export type TaxOptionErrorCode = 'unknown_option' | 'conflicting_options';

export class TaxOptionError extends Error {
  readonly code: TaxOptionErrorCode;
  /** The conflicting pair, in catalog order, when `code` is `conflicting_options`. */
  readonly conflict: readonly [TaxOptionId, TaxOptionId] | null;

  constructor(
    code: TaxOptionErrorCode,
    message: string,
    conflict: readonly [TaxOptionId, TaxOptionId] | null = null,
  ) {
    super(message);
    this.name = 'TaxOptionError';
    this.code = code;
    this.conflict = conflict;
  }
}

export function taxOptionDefinition(id: TaxOptionId): TaxOptionDefinition {
  const found = TAX_OPTION_CATALOG.find((option) => option.id === id);
  if (!found) throw new TaxOptionError('unknown_option', `unknown tax option: ${id}`);
  return found;
}

/**
 * Validates an enabled set and returns it in catalog (application) order.
 * Throws `unknown_option` for a name outside the catalog and
 * `conflicting_options` (carrying the pair) for a mutually exclusive set.
 * Duplicates and the caller's order do not matter.
 */
export function validateOptionSet(enabled: Iterable<string>): readonly TaxOptionId[] {
  const requested = new Set<TaxOptionId>();
  for (const id of enabled) {
    requested.add(taxOptionDefinition(id as TaxOptionId).id);
  }
  const ordered = TAX_OPTION_CATALOG.filter((option) => requested.has(option.id)).map(
    (option) => option.id,
  );
  for (let i = 0; i < ordered.length; i += 1) {
    for (let j = i + 1; j < ordered.length; j += 1) {
      const first = ordered[i]!;
      const second = ordered[j]!;
      if (
        taxOptionDefinition(first).excludes.includes(second) ||
        taxOptionDefinition(second).excludes.includes(first)
      ) {
        throw new TaxOptionError(
          'conflicting_options',
          `tax options ${first} and ${second} cannot be enabled together`,
          [first, second],
        );
      }
    }
  }
  return ordered;
}

/** The options a country's localization enables by default, in catalog order. */
export function optionsForCountry(countryCode: string): readonly TaxOptionId[] {
  const code = countryCode.toUpperCase();
  return TAX_OPTION_CATALOG.filter((option) => option.defaultFor.includes(code)).map(
    (option) => option.id,
  );
}
