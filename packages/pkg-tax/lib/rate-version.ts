// ADR 0011 rate-version selection: a pure module with no clock and no I/O.
// Intentional new behavior of this rewrite, not Odoo parity: Odoo taxes have
// a single rate and no effective dates. See docs/adr/0011-date-versioned-tax-rates.md.
//
// Date contract: dates are 'YYYY-MM-DD' strings naming a real calendar day
// in the supported AD domain 0001-01-01..9999-12-31. Gregorian dates have
// no year zero (PostgreSQL 19 docs), so year 0000, BC years and five-digit
// years are rejected at this seam; `null` is the only unbounded marker.
// `effectiveFrom` and `effectiveTo` are inclusive; null means unbounded on
// that side, so an imported/default tax with no provided dates carries one
// version with both null and covers every day. That is a compatibility
// convenience, not a claim of historical legal validity.
//
// The whole version list is validated before selection: an overlap anywhere
// in the list is ambiguous input and errors, even for a date outside the
// overlap, instead of silently picking a version.

import type { TaxInput } from './types';

export type TaxRateVersionErrorCode =
  | 'invalid_date'
  | 'invalid_version'
  | 'overlapping_versions'
  | 'no_versions'
  | 'no_version_for_date'
  | 'insufficient_tax_shape'
  | 'unsupported_preview'
  | 'preview_out_of_domain';

export class TaxRateVersionError extends Error {
  readonly code: TaxRateVersionErrorCode;

  constructor(code: TaxRateVersionErrorCode, message: string) {
    super(message);
    this.name = 'TaxRateVersionError';
    this.code = code;
  }
}

/** Inclusive version period: `null` is unbounded on that side. */
export interface TaxRateVersionDates {
  /** First day the version applies, inclusive. Null means unbounded (no start). */
  readonly effectiveFrom: string | null;
  /** Last day the version applies, inclusive. Null means unbounded (no end). */
  readonly effectiveTo: string | null;
}

/**
 * One leaf-tax date version of a tax (ADR 0011): the calculation type and
 * numeric amount that change over time. Formula, accounts, repartition
 * lines, tags and other tax configuration stay shared on the tax itself
 * (see `TaxInput`); only the type and amount are versioned in Wave 0.
 */
export interface LeafTaxRateVersionInput extends TaxRateVersionDates {
  /** Amount as in `TaxInput.amount` (10 means 10%; for `fixed` the amount per unit). */
  readonly amount: number;
  readonly amountType: TaxInput['amountType'];
}

/**
 * One group-tax date version: a tax whose calculation type is `group` on
 * those dates. `amount` mirrors the persisted rate-version row (the
 * database backfills `account_tax.amount` for every tax, groups included)
 * and is computationally inert for a group: `GroupTaxInput` carries no
 * amount, and materialization drops it. Selecting this metadata says which
 * calculation type applies on a date; it supplies no children and no leaf
 * configuration, and it does not forbid the same tax from having leaf
 * versions on other dates (the calculation type itself is versioned).
 */
export interface GroupTaxRateVersionInput extends TaxRateVersionDates {
  /** Persisted amount of the group version row. Inert for computation. */
  readonly amount: number;
  readonly amountType: 'group';
}

/** One date version of a tax (ADR 0011): the calculation type and numeric amount that change over time. */
export type TaxRateVersionInput = LeafTaxRateVersionInput | GroupTaxRateVersionInput;

const AMOUNT_TYPES: readonly string[] = ['percent', 'division', 'fixed', 'code', 'group'];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

/** Validates a 'YYYY-MM-DD' string as a real calendar day. Validated dates compare correctly as strings. */
export function assertValidDate(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    throw new TaxRateVersionError(
      'invalid_date',
      `${label} must be a 'YYYY-MM-DD' date string in AD years 0001..9999, got ${String(value)}`,
    );
  }
  const year = parseInt(value.slice(0, 4), 10);
  const month = parseInt(value.slice(5, 7), 10);
  const day = parseInt(value.slice(8, 10), 10);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new TaxRateVersionError('invalid_date', `${label} is not a real calendar day: ${value}`);
  }
}

export function assertValidVersion(version: TaxRateVersionInput, index: number): void {
  const label = `tax rate version ${index}`;
  if (version === null || typeof version !== 'object') {
    throw new TaxRateVersionError('invalid_version', `${label} must be an object`);
  }
  if (typeof version.amount !== 'number' || !Number.isFinite(version.amount)) {
    throw new TaxRateVersionError(
      'invalid_version',
      `${label} amount must be a finite number, got ${String(version.amount)}`,
    );
  }
  if (!AMOUNT_TYPES.includes(version.amountType)) {
    throw new TaxRateVersionError(
      'invalid_version',
      `${label} amountType must be one of ${AMOUNT_TYPES.join(', ')}, got ${String(version.amountType)}`,
    );
  }
  for (const bound of ['effectiveFrom', 'effectiveTo'] as const) {
    const value: unknown = version[bound];
    if (value !== null) {
      assertValidDate(value, `${label} ${bound}`);
    }
  }
  if (
    version.effectiveFrom !== null &&
    version.effectiveTo !== null &&
    version.effectiveFrom > version.effectiveTo
  ) {
    throw new TaxRateVersionError(
      'invalid_version',
      `${label} effectiveFrom ${version.effectiveFrom} is after effectiveTo ${version.effectiveTo}`,
    );
  }
}

function rangesOverlap(a: TaxRateVersionInput, b: TaxRateVersionInput): boolean {
  const start =
    a.effectiveFrom === null
      ? b.effectiveFrom
      : b.effectiveFrom === null
        ? a.effectiveFrom
        : a.effectiveFrom > b.effectiveFrom
          ? a.effectiveFrom
          : b.effectiveFrom;
  const end =
    a.effectiveTo === null
      ? b.effectiveTo
      : b.effectiveTo === null
        ? a.effectiveTo
        : a.effectiveTo < b.effectiveTo
          ? a.effectiveTo
          : b.effectiveTo;
  return start === null || end === null || start <= end;
}

function assertNoOverlaps(versions: readonly TaxRateVersionInput[]): void {
  for (let i = 0; i < versions.length; i += 1) {
    for (let j = i + 1; j < versions.length; j += 1) {
      if (rangesOverlap(versions[i] as TaxRateVersionInput, versions[j] as TaxRateVersionInput)) {
        throw new TaxRateVersionError(
          'overlapping_versions',
          `tax rate versions ${i} and ${j} overlap: versions of one tax must not overlap`,
        );
      }
    }
  }
}

/**
 * Chooses the version in effect on `documentDate` (ADR 0011).
 * Throws `TaxRateVersionError` for an invalid date, an empty or malformed
 * version list, overlapping versions, or a date no version covers: never a
 * nearest/current-rate fallback, and never a silent pick among overlaps.
 * Returns the matching version object from `versions` unchanged.
 */
export function selectTaxRateVersion(
  versions: readonly TaxRateVersionInput[],
  documentDate: string,
): TaxRateVersionInput {
  assertValidDate(documentDate, 'document date');
  if (versions === null || typeof versions !== 'object' || !Array.isArray(versions)) {
    throw new TaxRateVersionError('invalid_version', 'tax rate versions must be an array');
  }
  if (versions.length === 0) {
    throw new TaxRateVersionError('no_versions', 'no tax rate versions were provided');
  }
  versions.forEach((version, index) => assertValidVersion(version, index));
  assertNoOverlaps(versions);
  const version = versions.find(
    (candidate) =>
      (candidate.effectiveFrom === null || candidate.effectiveFrom <= documentDate) &&
      (candidate.effectiveTo === null || documentDate <= candidate.effectiveTo),
  );
  if (!version) {
    throw new TaxRateVersionError(
      'no_version_for_date',
      `no tax rate version covers document date ${documentDate}`,
    );
  }
  return version;
}

/**
 * A supplied tax object does not contain the complete shared configuration
 * of the shape the selected version needs. This is a limitation of the
 * pure helpers, which only see the shape they are handed: a tax calculation
 * type may change between versions (group on some dates, leaf on others),
 * and a later database adapter must materialize the complete shared
 * configuration (children for a group, the leaf fields for a leaf tax) for
 * the selected type. The helpers refuse to invent that missing shape; they
 * do not forbid the type change itself, which `selectTaxRateVersion` can
 * still select for the same version list.
 */
export function insufficientShape(message: string): TaxRateVersionError {
  return new TaxRateVersionError('insufficient_tax_shape', message);
}

const LEAF_AMOUNT_TYPES: readonly string[] = ['percent', 'division', 'fixed', 'code'];

export function applyLeafVersion(
  tax: TaxInput,
  versions: readonly TaxRateVersionInput[],
  documentDate: string,
): TaxInput {
  if (tax === null || typeof tax !== 'object' || !LEAF_AMOUNT_TYPES.includes(tax.amountType)) {
    const supplied = tax as TaxInput | null;
    const suppliedAmountType: unknown = supplied?.amountType;
    throw insufficientShape(
      `tax ${supplied?.id}: this helper requires a leaf-shaped tax (amountType percent/division/fixed/code), but the supplied tax has amountType '${String(suppliedAmountType)}'${suppliedAmountType === 'group' ? ' (group-shaped)' : ''}; a database adapter must materialize the complete leaf configuration for the selected type`,
    );
  }
  const version = selectTaxRateVersion(versions, documentDate);
  if (version.amountType === 'group') {
    throw insufficientShape(
      `tax ${tax.id}: the version in effect on ${documentDate} is a group version, but only a leaf-shaped tax was supplied to this helper; a database adapter must materialize the group shape (children) for the selected type instead of this helper inventing it`,
    );
  }
  return { ...tax, amount: version.amount, amountType: version.amountType };
}

/**
 * Applies the leaf version in effect on `documentDate` to a shared leaf
 * tax: returns a new `TaxInput` with the version's `amount` and
 * `amountType` and every other shared field (sequence, formula,
 * repartition lines, tags via repartition, price-include settings) copied
 * from `tax`. The input tax is not mutated. The result is a plain tax input
 * for the existing computation entry points.
 *
 * If the version in effect is a group version, this helper throws an
 * `insufficient_tax_shape` error instead of corrupting the leaf tax: only
 * a leaf-shaped object was supplied, and the group shape (children) must
 * be materialized by a database adapter (see `selectGroupTaxForDate`).
 */
export function selectTaxForDate(
  tax: TaxInput,
  versions: readonly LeafTaxRateVersionInput[],
  documentDate: string,
): TaxInput {
  return applyLeafVersion(tax, versions, documentDate);
}
