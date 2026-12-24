// Pure decisions of the exhibitors controllers.
// Source: odoo-old/addons/website_event_exhibitor/controllers/exhibitor.py
// (pinned 67611077d3ee). Searches, recordsets, HTTP and random sampling stay
// with the caller.

import type { Domain, DomainLeaf } from './types';

/** Sponsor types shown on the frontend (:20). */
export const FRONTEND_EXHIBITOR_TYPES = ['exhibitor', 'online'] as const;

/** How many other exhibitors the detail sidebar keeps (:169). */
export const OTHER_SPONSORS_LIMIT = 30;

/** Search values defaulted by `_event_exhibitors_get_values` (:44-46). */
export interface ExhibitorSearches {
  readonly search: string;
  readonly countries: string;
  readonly sponsorships: string;
}

/** The three search keys, empty when absent. */
export function defaultExhibitorSearches(searches: Partial<ExhibitorSearches>): ExhibitorSearches {
  return {
    search: searches.search ?? '',
    countries: searches.countries ?? '',
    sponsorships: searches.sponsorships ?? '',
  };
}

export interface SponsorBaseDomainInput {
  readonly eventId: number;
  /** `request.env.user.has_group('event.group_event_registration_desk')`. */
  readonly isEventUser: boolean;
}

/**
 * `_get_event_sponsors_base_domain` (:17-24): the event's exhibitor/online
 * sponsors, published only for non event users.
 */
export function getEventSponsorsBaseDomain(input: SponsorBaseDomainInput): DomainLeaf[] {
  const domain: DomainLeaf[] = [
    ['event_id', '=', input.eventId],
    ['exhibitor_type', 'in', [...FRONTEND_EXHIBITOR_TYPES]],
  ];
  if (!input.isEventUser) domain.push(['is_published', '=', true]);
  return domain;
}

export interface ExhibitorsSearchDomainInput extends SponsorBaseDomainInput {
  readonly search: string;
  readonly countryIds: readonly number[];
  readonly sponsorshipIds: readonly number[];
}

/**
 * `_event_exhibitors_get_values` search domain (:47-71): the base domain
 * plus name-or-description, country and sponsor type filters.
 */
export function buildExhibitorsSearchDomain(input: ExhibitorsSearchDomainInput): Domain {
  let domain: Domain = getEventSponsorsBaseDomain(input);
  if (input.search) {
    domain = [
      ...domain,
      '|',
      ['name', 'ilike', input.search],
      ['website_description', 'ilike', input.search],
    ];
  }
  if (input.countryIds.length > 0) {
    domain = [...domain, ['partner_id.country_id', 'in', input.countryIds]];
  }
  if (input.sponsorshipIds.length > 0) {
    domain = [...domain, ['sponsor_type_id', 'in', input.sponsorshipIds]];
  }
  return domain;
}

/**
 * `literal_eval` of an id list, as used by `_get_search_countries` and
 * `_get_search_sponsorships` (:219-237). A non-list literal or a malformed
 * one is ignored, like Odoo's `except Exception: pass`; only integer ids are
 * kept, the ORM's coercion of strings is the caller's.
 */
export function parseLiteralIdList(rawSearch: string): number[] {
  const trimmed = rawSearch.trim();
  if (!trimmed) return [];
  try {
    return idValues(JSON.parse(trimmed));
  } catch {
    // Python literal_eval also reads tuples and sets: strip the brackets.
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if (!'[({'.includes(first) || !'])}'.includes(last)) return [];
    const inner = trimmed.slice(1, -1);
    return idValues(inner.split(',').map((part) => part.trim().replace(/^['"]|['"]$/g, '')));
  }
}

function idValues(values: unknown): number[] {
  if (!Array.isArray(values)) return [];
  const ids: number[] = [];
  for (const value of values) {
    if (typeof value === 'number' && Number.isInteger(value)) {
      ids.push(value);
    } else if (typeof value === 'string' && /^\d+$/.test(value)) {
      ids.push(Number(value));
    } else {
      // Not an id: the literal is unusable, as when literal_eval raises.
      return [];
    }
  }
  return ids;
}

/**
 * `_get_search_countries`/`_get_search_sponsorships` id set (:221-226,
 * :231-236): the posted form ids plus the parsed search literal. The
 * subsequent search that keeps existing ids and orders them is the caller's.
 */
export function collectSearchIds(formValues: readonly string[], rawSearch: string): number[] {
  const ids = new Set<number>();
  for (const value of formValues) {
    const id = Number.parseInt(value, 10);
    if (Number.isInteger(id)) ids.add(id);
  }
  for (const id of parseLiteralIdList(rawSearch)) ids.add(id);
  return [...ids];
}

/** Sponsors ordered by sponsor type sequence, then their own sequence (:77). */
export interface SponsorSortValues {
  readonly sponsorTypeSequence: number;
  readonly sequence: number;
}

/** Comparator for `sorted(key=(sponsor_type_id.sequence, sequence))`. */
export function compareSponsorsForCategory(a: SponsorSortValues, b: SponsorSortValues): number {
  return a.sponsorTypeSequence - b.sponsorTypeSequence || a.sequence - b.sequence;
}

/** One sponsor in the category grouping (:82-101). */
export interface SponsorCategoryEntry {
  readonly id: number;
  readonly sponsorTypeId: number;
  readonly isPublished: boolean;
}

export interface SponsorCategoryGroup {
  readonly sponsorshipId: number;
  readonly sponsorIds: number[];
}

/**
 * `_event_exhibitors_get_values` category grouping (:82-101): sponsors are
 * grouped by type in first-seen order; event users see published sponsors
 * first, each half shuffled, others see the whole group shuffled.
 * `shuffle` is injected because `random.sample` is impure.
 */
export function categorizeSponsors(
  sponsors: readonly SponsorCategoryEntry[],
  isEventUser: boolean,
  shuffle: (ids: readonly number[]) => number[],
): SponsorCategoryGroup[] {
  const groups = new Map<number, SponsorCategoryEntry[]>();
  for (const sponsor of sponsors) {
    const group = groups.get(sponsor.sponsorTypeId);
    if (group) group.push(sponsor);
    else groups.set(sponsor.sponsorTypeId, [sponsor]);
  }
  const categories: SponsorCategoryGroup[] = [];
  for (const [sponsorshipId, group] of groups) {
    const ids = group.map((sponsor) => sponsor.id);
    if (isEventUser) {
      const published = group.filter((sponsor) => sponsor.isPublished).map((sponsor) => sponsor.id);
      const unpublished = group
        .filter((sponsor) => !sponsor.isPublished)
        .map((sponsor) => sponsor.id);
      categories.push({
        sponsorshipId,
        sponsorIds: [...shuffle(published), ...shuffle(unpublished)],
      });
    } else {
      categories.push({ sponsorshipId, sponsorIds: shuffle(ids) });
    }
  }
  return categories;
}

export interface SponsorFilterEntry {
  readonly sponsorTypeId: number;
  readonly country: { readonly id: number; readonly name: string } | null;
}

export interface SponsorFilterValues {
  readonly sponsorTypeIds: number[];
  readonly countries: { id: number; name: string }[];
}

/**
 * `sponsors_all.mapped('sponsor_type_id')` and
 * `mapped('partner_id.country_id').sorted('name')` (:79-80): unique sponsor
 * types in sponsor order, and unique countries sorted by name.
 */
export function collectSponsorFilterValues(
  sponsors: readonly SponsorFilterEntry[],
): SponsorFilterValues {
  const sponsorTypeIds: number[] = [];
  const countries = new Map<number, { id: number; name: string }>();
  for (const sponsor of sponsors) {
    if (!sponsorTypeIds.includes(sponsor.sponsorTypeId)) sponsorTypeIds.push(sponsor.sponsorTypeId);
    if (sponsor.country && !countries.has(sponsor.country.id)) {
      countries.set(sponsor.country.id, { id: sponsor.country.id, name: sponsor.country.name });
    }
  }
  const sortedCountries = [...countries.values()].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  return { sponsorTypeIds, countries: sortedCountries };
}

/** The detail page excludes the current sponsor (:142-146). */
export function buildOtherSponsorsDomain(
  baseDomain: readonly DomainLeaf[],
  sponsorId: number,
): DomainLeaf[] {
  return [...baseDomain, ['id', '!=', sponsorId]];
}

/** One candidate of the "other exhibitors" sidebar (:150-156). */
export interface OtherSponsorSortValues {
  readonly isPublished: boolean;
  readonly isInOpeningHours: boolean;
  readonly sameCountryAsCurrent: boolean;
  readonly sponsorTypeSequence: number;
  readonly random: number;
}

/**
 * The `sorted(key=..., reverse=True)` comparator: published, open and same
 * country first, then the lowest sponsor type sequence, then the random draw.
 */
export function compareOtherSponsors(a: OtherSponsorSortValues, b: OtherSponsorSortValues): number {
  return (
    Number(b.isPublished) - Number(a.isPublished) ||
    Number(b.isInOpeningHours) - Number(a.isInOpeningHours) ||
    Number(b.sameCountryAsCurrent) - Number(a.sameCountryAsCurrent) ||
    a.sponsorTypeSequence - b.sponsorTypeSequence ||
    b.random - a.random
  );
}

/**
 * `options.get('widescreen', False)` to bool (:158-159): '0' is false, any
 * other string is truthy like Python's `bool`, and an absent option is false.
 */
export function parseWidescreenOption(option: string | boolean | null | undefined): boolean {
  if (option === '0') return false;
  return Boolean(option);
}
