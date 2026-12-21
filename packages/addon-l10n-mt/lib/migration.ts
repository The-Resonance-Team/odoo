/**
 * Pure plan of the l10n_mt 1.1 data migration
 * (migrations/1.1/post-fix-tax-grid-tags.py:8-103).
 *
 * migrate() unions the 7% and 5% sale taxes of every Malta company, by
 * xmlid (post-fix-tax-grid-tags.py:78-88), resolves six tax tags by name and
 * country MT (:90-95), then rewrites journal-item tag links and tax
 * repartition-line tag links from III.1 to III.2 for the 7% taxes and to
 * III.3 for the 5% taxes (:97-101). This module keeps those selection and
 * rewrite decisions; the SQL that applies them (:21-66) is database work and
 * is not ported.
 */

export interface MtMigrationTaxSelection {
  readonly rate: 7 | 5;
  /** Company-scoped tax xmlids, in env.ref lookup order. */
  readonly taxXmlids: readonly string[];
}

/**
 * The four sale taxes one company contributes, as
 * `account.{company.id}_{template xmlid}`. Odoo uses raise_if_not_found=False
 * (:81-88), so a missing one simply drops out, and unions the recordsets of
 * every MT company.
 */
export function mtMigrationTaxSelections(companyId: number): readonly MtMigrationTaxSelection[] {
  const prefix = `account.${companyId}_`;
  return [
    { rate: 7, taxXmlids: [`${prefix}VAT_S_IN_MT_7_G`, `${prefix}VAT_S_IN_MT_7_S`] },
    { rate: 5, taxXmlids: [`${prefix}VAT_S_IN_MT_5_G`, `${prefix}VAT_S_IN_MT_5_S`] },
  ];
}

export interface MtTagReplacement {
  readonly rate: 7 | 5;
  /** True selects journal-item base lines through account_tax_rel, false the tax lines. */
  readonly isBase: boolean;
  readonly oldTagName: string;
  readonly newTagName: string;
}

/** The four rewrites in migrate() call order (:97-101). */
export const MT_TAG_REPLACEMENTS: readonly MtTagReplacement[] = [
  { rate: 7, isBase: false, oldTagName: 'III.1_tax', newTagName: 'III.2_tax' },
  { rate: 7, isBase: true, oldTagName: 'III.1_base', newTagName: 'III.2_base' },
  { rate: 5, isBase: false, oldTagName: 'III.1_tax', newTagName: 'III.3_tax' },
  { rate: 5, isBase: true, oldTagName: 'III.1_base', newTagName: 'III.3_base' },
];

/** All tag names resolved by migrate(), each searched with country MT. */
export const MT_MIGRATION_TAG_NAMES = [
  'III.1_base',
  'III.1_tax',
  'III.2_base',
  'III.2_tax',
  'III.3_base',
  'III.3_tax',
] as const;

/** One rewrite with the tax ids it applies to. */
export interface MtAppliedTagReplacement extends MtTagReplacement {
  readonly taxXmlids: readonly string[];
}

export interface MtMigrationAvailability {
  /** Tax xmlids env.ref returned (raise_if_not_found=False). */
  readonly availableTaxXmlids: Iterable<string>;
  /** Tag names the country-MT search returned. */
  readonly availableTagNames: Iterable<string>;
}

/**
 * The rewrites migrate() actually applies: _replace_tags_sql returns 0 when
 * it has no tax ids, no old tag or no new tag (:9-10), so a replacement needs
 * at least one selected tax and both of its tags.
 */
export function mtApplicableTagReplacements(
  selections: readonly MtMigrationTaxSelection[],
  availability: MtMigrationAvailability,
): readonly MtAppliedTagReplacement[] {
  const taxXmlids = new Set(availability.availableTaxXmlids);
  const tagNames = new Set(availability.availableTagNames);
  return MT_TAG_REPLACEMENTS.flatMap((replacement) => {
    // migrate() unions the recordsets of every company (:78-88).
    const selected = [
      ...new Set(
        selections
          .filter((row) => row.rate === replacement.rate)
          .flatMap((row) => row.taxXmlids)
          .filter((xmlid) => taxXmlids.has(xmlid)),
      ),
    ];
    if (selected.length === 0) return [];
    if (!tagNames.has(replacement.oldTagName) || !tagNames.has(replacement.newTagName)) return [];
    return [{ ...replacement, taxXmlids: selected }];
  });
}
