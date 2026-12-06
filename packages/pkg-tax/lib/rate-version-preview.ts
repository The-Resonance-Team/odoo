// ADR 0011 split preview (pure planning, no write): the confirmed Wave 0
// case of one existing all-time version plus one finite proposed version,
// producing the before / proposed / after segments an accountant confirms
// before anything is written. This module never records a confirmation and
// never mutates its inputs; the transactional confirmation, stale-preview
// protection and document posting integration are later service work.
//
// Calendar arithmetic is hand-rolled Gregorian day arithmetic over the
// supported YYYY-MM-DD domain (AD 0001..9999), matching the validator in
// ./rate-version.ts: effective dates are timezone-free calendar days, so no
// clock, timezone or date library is involved.

import { assertValidVersion, TaxRateVersionError } from './rate-version';

import type { TaxRateVersionInput } from './rate-version';

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

function formatYmd(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

function parseYmd(value: string): [number, number, number] {
  return [
    parseInt(value.slice(0, 4), 10),
    parseInt(value.slice(5, 7), 10),
    parseInt(value.slice(8, 10), 10),
  ];
}

/** The calendar day before a validated YYYY-MM-DD date (may leave the supported domain at the edges). */
function dayBefore(value: string): string {
  const [year, month, day] = parseYmd(value);
  if (day > 1) return formatYmd(year, month, day - 1);
  if (month > 1) return formatYmd(year, month - 1, daysInMonth(year, month - 1));
  return formatYmd(year - 1, 12, 31);
}

/** The calendar day after a validated YYYY-MM-DD date (may leave the supported domain at the edges). */
function dayAfter(value: string): string {
  const [year, month, day] = parseYmd(value);
  if (day < daysInMonth(year, month)) return formatYmd(year, month, day + 1);
  if (month < 12) return formatYmd(year, month + 1, 1);
  return formatYmd(year + 1, 1, 1);
}

/**
 * Previews adding `proposedVersion` to `existingVersions` (ADR 0011
 * confirmed case only): exactly one existing all-time version and one
 * finite proposed version. Returns a new three-segment version list: the
 * existing type and amount before the proposed period, the proposed type
 * and amount inside it, and the existing type and amount after it, with
 * inclusive bounds. The calculation type may differ between the existing
 * and proposed versions (group and leaf included); this planning function
 * only carries metadata and materializes nothing.
 *
 * This is a preview: it writes nothing, records no confirmation and does
 * not mutate its inputs. Unsupported edits (anything other than the one
 * confirmed shape) throw an explicit `TaxRateVersionError` instead of an
 * invented policy.
 */
export function previewTaxRateVersions(
  existingVersions: readonly TaxRateVersionInput[],
  proposedVersion: TaxRateVersionInput,
): TaxRateVersionInput[] {
  if (!Array.isArray(existingVersions)) {
    throw new TaxRateVersionError('invalid_version', 'existing tax rate versions must be an array');
  }
  if (existingVersions.length === 0) {
    throw new TaxRateVersionError('no_versions', 'no tax rate versions were provided');
  }
  existingVersions.forEach((version, index) => assertValidVersion(version, index));
  assertValidVersion(proposedVersion, 0);
  const existing = existingVersions[0] as TaxRateVersionInput;
  if (
    existingVersions.length !== 1 ||
    existing.effectiveFrom !== null ||
    existing.effectiveTo !== null
  ) {
    throw new TaxRateVersionError(
      'unsupported_preview',
      'preview supports exactly one existing all-time tax rate version; other existing version lists are not supported yet',
    );
  }
  if (proposedVersion.effectiveFrom === null || proposedVersion.effectiveTo === null) {
    throw new TaxRateVersionError(
      'unsupported_preview',
      'proposed tax rate version must have finite effectiveFrom and effectiveTo dates',
    );
  }
  if (proposedVersion.effectiveFrom === '0001-01-01') {
    throw new TaxRateVersionError(
      'preview_out_of_domain',
      'proposed version starts on 0001-01-01, so its predecessor would fall outside the supported AD 0001..9999 date domain; refusing to silently drop the coverage before it',
    );
  }
  if (proposedVersion.effectiveTo === '9999-12-31') {
    throw new TaxRateVersionError(
      'preview_out_of_domain',
      'proposed version ends on 9999-12-31, so its successor would fall outside the supported AD 0001..9999 date domain; refusing to silently drop the coverage after it',
    );
  }
  return [
    { ...existing, effectiveFrom: null, effectiveTo: dayBefore(proposedVersion.effectiveFrom) },
    { ...proposedVersion },
    { ...existing, effectiveFrom: dayAfter(proposedVersion.effectiveTo), effectiveTo: null },
  ];
}
