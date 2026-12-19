// Pure ports of the event website search values.
// Source: odoo-old/addons/website_event/models/event_event.py (pinned
// 67611077d3ee)
//   _search_build_dates    :544-579
//   _search_get_detail     :581-666
//   _search_render_results :668-673
// and odoo-old/addons/website/models/ir_http.py:216-230 (unslug).
// The searches, the website record and the rendering stay in the caller.

import type { Domain, DomainItem } from './domain';

import { addMonths, wallClockInTimeZone, wallToUtc } from './time-zone';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Python str.capitalize: first character upper, the rest lower. */
function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export interface SearchDateFilter {
  readonly key: string;
  readonly label: string;
  readonly domain: Domain;
}

export interface SearchBuildDatesInput {
  readonly now: Date;
  readonly timeZone: string;
  /** babel's month name (LLLL) of the localized month value. */
  readonly monthName?: (monthIndex: number) => string;
}

/**
 * `_search_build_dates` (:544-579): the scheduled, today, this month, past
 * and all filters with their domains. Odoo starts from the UTC midnight of
 * today tagged with the user timezone, so the month end converts that wall
 * clock back to UTC; the month label formats the wall clock in the user
 * timezone and capitalizes it.
 */
export function searchBuildDates(input: SearchBuildDatesInput): SearchDateFilter[] {
  const monthName = input.monthName ?? ((month: number) => MONTHS[month] ?? '');
  // fields.Datetime.today() replaces hour/minute/second but keeps microseconds.
  const utcMidnight = new Date(input.now);
  utcMidnight.setUTCHours(0, 0, 0, input.now.getUTCMilliseconds());
  const todayEndWall = new Date(utcMidnight);
  todayEndWall.setUTCHours(23, 59, 59, input.now.getUTCMilliseconds());
  const utcTodayEnd = wallToUtc(todayEndWall, input.timeZone);

  const monthFilter = (monthsDelta: number): SearchDateFilter => {
    const monthBegin = new Date(utcMidnight);
    monthBegin.setUTCDate(1);
    const utcMonthEnd = wallToUtc(addMonths(monthBegin, monthsDelta + 1), input.timeZone);
    const localizedMonth = wallClockInTimeZone(addMonths(utcMidnight, monthsDelta), input.timeZone);
    const label =
      monthsDelta === 0 ? 'This month' : capitalize(monthName(localizedMonth.getUTCMonth()));
    return {
      key: 'month',
      label,
      domain: [
        ['date_end', '>=', input.now],
        ['date_begin', '<', utcMonthEnd],
      ],
    };
  };

  return [
    { key: 'scheduled', label: 'Scheduled Events', domain: [['date_end', '>=', input.now]] },
    {
      key: 'today',
      label: 'Today',
      domain: [
        ['date_end', '>', input.now],
        ['date_begin', '<', utcTodayEnd],
      ],
    },
    monthFilter(0),
    { key: 'old', label: 'Past Events', domain: [['date_end', '<', input.now]] },
    { key: 'all', label: 'All Events', domain: [] },
  ];
}

/** Python literal_eval for the tag id list, only the list shape. */
function literalEvalTagIds(value: string): bigint[] {
  const trimmed = value.trim();
  if (!trimmed.startsWith('[')) {
    throw new SyntaxError('malformed tag id list');
  }
  const parsed = JSON.parse(trimmed) as unknown;
  if (!Array.isArray(parsed)) {
    throw new SyntaxError('malformed tag id list');
  }
  return parsed.map((entry) => BigInt(Number(entry)));
}

/**
 * The tag id resolution of `_search_get_detail` (:592-600): the slug ids
 * first, then the JSON list when there are none; null where Odoo catches a
 * SyntaxError and keeps no tag filter.
 */
export function resolveSearchTagIds(
  tags: string,
  unslug: (value: string) => bigint | null,
): bigint[] | null {
  try {
    let ids = tags
      .split(',')
      .map((tag) => unslug(tag))
      .filter((id): id is bigint => id !== null);
    if (ids.length === 0) ids = literalEvalTagIds(tags);
    return ids;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export interface SearchTagRef {
  readonly id: bigint;
  readonly categoryId: bigint | null;
}

export interface EventSearchDetailInput {
  /** `website.website_domain()`. */
  readonly websiteDomain: Domain;
  readonly date?: string | null;
  readonly country?: string | null;
  readonly eventType?: string | null;
  readonly includeOnlineEvents?: boolean;
  readonly now: Date;
  readonly timeZone: string;
  readonly monthName?: (monthIndex: number) => string;
  /** Resolved tag ids, null when the tags string was unparsable. */
  readonly tagIds?: readonly bigint[] | null;
  /** `event.tag` search over the tag ids, with their category. */
  readonly searchTags?: readonly SearchTagRef[];
  /** `event.event.sudo()._search([('address_search', 'ilike', term)])`. */
  readonly searchInAddress: (searchTerm: string) => Domain;
  readonly groupName?: string;
}

export interface SearchMapping {
  readonly name: string;
  readonly type: string;
  readonly match?: boolean;
  readonly truncate?: boolean;
  readonly html?: boolean;
}

export interface EventSearchDetail {
  readonly model: 'event.event';
  readonly baseDomain: Domain;
  readonly searchFields: readonly string[];
  readonly searchExtra: (searchTerm: string) => Domain;
  readonly fetchFields: readonly string[];
  readonly mapping: Readonly<Record<string, SearchMapping>>;
  readonly icon: string;
  readonly dates: readonly SearchDateFilter[];
  readonly currentDate: string | null;
  readonly searchTags: readonly SearchTagRef[];
  readonly noDateDomain: Domain;
  readonly noCountryDomain: Domain;
  readonly groupName: string;
  readonly sequence: number;
}

/**
 * `_search_get_detail` (:581-666): the visible-event domain narrowed by type,
 * tags, country and date, plus the search metadata the website fuzzy search
 * consumes. The tag grouping searches existing tags, which is the caller's.
 */
export function searchGetDetail(input: EventSearchDetailInput): EventSearchDetail {
  const date = input.date ?? 'all';
  const eventType = input.eventType ?? 'all';
  const domain: DomainItem[] = [...input.websiteDomain];
  domain.push(['is_visible_on_website', '=', true]);
  if (eventType !== 'all') {
    domain.push(['event_type_id', '=', Number(eventType)]);
  }
  const searchTags = input.searchTags ?? [];
  if (input.tagIds !== null && input.tagIds !== undefined) {
    const byCategory = new Map<bigint | null, bigint[]>();
    for (const tag of searchTags) {
      const group = byCategory.get(tag.categoryId) ?? [];
      group.push(tag.id);
      byCategory.set(tag.categoryId, group);
    }
    for (const tagIds of byCategory.values()) {
      domain.push(['tag_ids', 'in', tagIds]);
    }
  }

  const noCountryDomain: DomainItem[] = [...domain];
  if (input.country) {
    if (input.country === 'online') {
      domain.push(['country_id', '=', false]);
    } else if (input.country !== 'all') {
      domain.push([
        'country_id',
        'in',
        input.includeOnlineEvents ? [Number(input.country), false] : [Number(input.country)],
      ]);
    }
  }

  const noDateDomain: Domain = [...domain];
  const dates = searchBuildDates({
    now: input.now,
    timeZone: input.timeZone,
    monthName: input.monthName,
  });
  let currentDate: string | null = null;
  for (const dateDetails of dates) {
    if (date === dateDetails.key) {
      domain.push(...dateDetails.domain);
      noCountryDomain.push(...dateDetails.domain);
      if (dateDetails.key !== 'scheduled') currentDate = dateDetails.label;
    }
  }

  const mapping: Record<string, SearchMapping> = {
    name: { name: 'name', type: 'text', match: true },
    website_url: { name: 'website_url', type: 'text', truncate: false },
    search_item_metadata: { name: 'date_begin', type: 'date' },
    image_url: { name: 'image_url', type: 'html' },
    tags: { name: 'tag_ids', type: 'tags', match: true },
    description: { name: 'subtitle', type: 'text', html: true, match: true },
  };

  return {
    model: 'event.event',
    baseDomain: domain,
    searchFields: ['name', 'tag_ids.name', 'subtitle'],
    searchExtra: input.searchInAddress,
    fetchFields: ['name', 'website_url', 'date_begin', 'subtitle'],
    mapping,
    icon: 'confirmation_number',
    dates,
    currentDate,
    searchTags,
    noDateDomain,
    noCountryDomain,
    groupName: input.groupName ?? 'Events',
    sequence: 40,
  };
}

export interface SearchResultEvent {
  readonly tags: readonly { readonly id: bigint; readonly name: string }[];
  readonly imageUrl: string | null;
}

export interface SearchResultData {
  readonly tagIds: readonly { readonly id: bigint; readonly name: string }[];
  readonly imageUrl: string | null;
}

/**
 * `_search_render_results` (:668-673): each result's tag read values and its
 * cover image URL, on top of the parent mapping.
 */
export function renderSearchResults(events: readonly SearchResultEvent[]): SearchResultData[] {
  return events.map((event) => ({ tagIds: event.tags, imageUrl: event.imageUrl }));
}
