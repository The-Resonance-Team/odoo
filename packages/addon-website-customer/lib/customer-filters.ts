// Pure ports of the customers controller filter groups.
// Source: odoo-old/addons/website_customer/controllers/main.py (pinned
// 67611077d3ee):
//   industry groups and options :87-101
//   country groups and fallback :103-124
// The _read_group searches and the rendered recordsets stay in the caller.

import type { Domain, DomainItem } from './domain';

/** One industry group row: `industry_id` (null when empty) and `__count`. */
export interface IndustryGroup {
  /** `industry_id.id`; null for the group of partners without an industry. */
  readonly id: number | null;
  /** `industry_id.name`; '' for the empty group. */
  readonly name: string;
  /** `industry_id.display_name`; '' for the empty group. */
  readonly displayName: string;
  readonly count: number;
}

/** The selected industry record, as plain values. */
export interface SelectedIndustry {
  readonly id: number;
  readonly name: string;
  /** `industry.exists()`. */
  readonly exists: boolean;
}

/** Python compares strings by code point; JS `<` compares UTF-16 code units. */
function compareCodePoints(left: string, right: string): number {
  const leftPoints = [...left];
  const rightPoints = [...right];
  const length = Math.min(leftPoints.length, rightPoints.length);
  for (let index = 0; index < length; index += 1) {
    const diff =
      (leftPoints[index]?.codePointAt(0) ?? 0) - (rightPoints[index]?.codePointAt(0) ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return leftPoints.length - rightPoints.length;
}

/**
 * The `_read_group` post-processing (:87-91): a selected industry that is not
 * in the groups (and exists) is added with count 0, then the groups are sorted
 * by `name or ''`. The input is not mutated.
 */
export function mergeIndustryGroup(
  groups: readonly IndustryGroup[],
  industry: SelectedIndustry | null,
): IndustryGroup[] {
  const merged = [...groups];
  if (!industry) {
    return merged;
  }
  if (!merged.some((group) => group.id === industry.id) && industry.exists) {
    merged.push({
      id: industry.id,
      name: industry.name,
      displayName: industry.name,
      count: 0,
    });
    merged.sort((left, right) => compareCodePoints(left.name || '', right.name || ''));
  }
  return merged;
}

/** The industry narrowing of the customer domain (:88). */
export function withIndustryFilter(domain: Domain, industryId: number): Domain {
  const items: DomainItem[] = [...domain, ['industry_id', '=', industryId]];
  return items;
}

/** One filter choice: the Odoo `(id, label)` tuple flattened. */
export interface FilterOption {
  /** The tuple id: 0 for the all option, null for Odoo's False group value. */
  readonly id: number | null;
  /** The tuple label; '' when Odoo stores False. */
  readonly label: string;
  readonly count: number;
}

/** The `_("All Industries")` source label (:95); the caller translates it. */
export const ALL_INDUSTRIES_LABEL = 'All Industries';

/** The `_("All Countries")` source label (:118); the caller translates it. */
export const ALL_COUNTRIES_LABEL = 'All Countries';

function filterOptions(
  rows: readonly { id: number | null; label: string; count: number }[],
  allLabel: string,
): FilterOption[] {
  const options: FilterOption[] = [
    {
      id: 0,
      label: allLabel,
      count: rows.reduce((total, row) => total + row.count, 0),
    },
  ];
  for (const row of rows) {
    options.push({ id: row.id, label: row.id === null ? '' : row.label, count: row.count });
  }
  return options;
}

/** The industry filter values (:93-101): the all option with the total, then each group. */
export function buildIndustryOptions(
  groups: readonly IndustryGroup[],
  allLabel: string = ALL_INDUSTRIES_LABEL,
): FilterOption[] {
  return filterOptions(
    groups.map((group) => ({
      id: group.id,
      label: group.displayName,
      count: group.count,
    })),
    allLabel,
  );
}

/** One country group row: `country_id` (null when empty) and `__count`. */
export interface CountryGroup {
  readonly id: number | null;
  /** `country_id.sudo().display_name`; '' for the empty group. */
  readonly displayName: string;
  readonly count: number;
}

/** The country filter values (:116-124). */
export function buildCountryOptions(
  groups: readonly CountryGroup[],
  allLabel: string = ALL_COUNTRIES_LABEL,
): FilterOption[] {
  return filterOptions(
    groups.map((group) => ({
      id: group.id,
      label: group.displayName,
      count: group.count,
    })),
    allLabel,
  );
}

export interface CountryFilterResolution {
  /** `fallback_all_countries`: no customer for the selected country, but some for others. */
  readonly fallbackAllCountries: boolean;
  /** The country kept for the page; null when the fallback cleared it. */
  readonly countryId: number | null;
  /** Whether the country narrows the customer domain (`else` branch, :114). */
  readonly appliesToDomain: boolean;
}

/**
 * The country fallback decision (:106-114): when the selected country has no
 * group while other countries do, the page falls back to all countries and
 * the domain keeps no country filter; with no groups the country still
 * narrows the domain, as Odoo does.
 */
export function resolveCountryFilter(
  countryId: number | null,
  groupCountryIds: readonly (number | null)[],
): CountryFilterResolution {
  if (countryId === null) {
    return { fallbackAllCountries: false, countryId: null, appliesToDomain: false };
  }
  if (groupCountryIds.length > 0 && !groupCountryIds.includes(countryId)) {
    return { fallbackAllCountries: true, countryId: null, appliesToDomain: false };
  }
  return { fallbackAllCountries: false, countryId, appliesToDomain: true };
}
