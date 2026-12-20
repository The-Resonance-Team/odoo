/**
 * The 1.1 pre-migration of l10n_ro (addons/l10n_ro/migrations/1.1/pre-migrate.py:
 * 5-20) as pure xmlid lists.
 *
 * Odoo resolves each xmlid with raise_if_not_found=False and then issues two
 * SQL statements: delete the report lines, and delete the expressions of the
 * aggregation lines. The resolution and the database writes are out of scope;
 * this module only reproduces which xmlids the migration targets.
 */
export const RO_MODULE = 'l10n_ro';

/** pre-migrate.py:6-7: lines deleted from the report. */
const REPORT_LINE_CODES = [
  '91',
  '92',
  '101',
  '102',
  '111',
  '112',
  '123',
  '241',
  '242',
  '251',
  '252',
  '26',
  '261',
  '262',
  '273',
] as const;

/** pre-migrate.py:9-10: lines whose expressions are deleted. */
const AGGREGATION_LINE_CODES = ['24', '25', '26'] as const;

function prefixed(kind: 'baza' | 'tva', code: string): string {
  return `${RO_MODULE}.account_tax_report_ro_${kind}_rd${code}`;
}

export interface RoMigrationTargets {
  /** Xmlids of account.report.line records to delete. */
  readonly deleteLineXmlids: readonly string[];
  /** Xmlids of account.report.line records whose expressions are deleted. */
  readonly removeAggregationLineXmlids: readonly string[];
}

/**
 * The migration targets, in Odoo's list-comprehension order: every `baza`
 * line first, then every `tva` line, each in code order.
 */
export function roMigrationTargets(
  lineCodes: readonly string[] = REPORT_LINE_CODES,
  aggregationCodes: readonly string[] = AGGREGATION_LINE_CODES,
): RoMigrationTargets {
  return {
    deleteLineXmlids: [
      ...lineCodes.map((code) => prefixed('baza', code)),
      ...lineCodes.map((code) => prefixed('tva', code)),
    ],
    removeAggregationLineXmlids: [
      ...aggregationCodes.map((code) => prefixed('baza', code)),
      ...aggregationCodes.map((code) => prefixed('tva', code)),
    ],
  };
}
