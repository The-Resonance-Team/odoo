// Pure ports of link.tracker decisions Odoo 20 makes on one record
// (addons/link_tracker/models/link_tracker.py).
// The ORM search, create, computed-field writes and translations stay in the
// caller; these functions decide values or raise the UserError message.

import { TRACKING_FIELDS } from '@odoo/addon-utm';

import { LinkTrackerError } from './errors';
import { validateUrl } from './url';

export type TrackerVals = Record<string, unknown>;

/**
 * `_search_short_url` (link_tracker.py:55-67): the code part of a short URL,
 * or a list of codes for an OrderedSet-like value. Returns null where Odoo
 * returns NotImplemented (the caller keeps its own domain).
 */
export function shortUrlSearchCodes(value: unknown, baseUrl: string): string | unknown[] | null {
  const base = `${baseUrl}/r/`;
  if (typeof value === 'string') return value.replaceAll(base, '');
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? item.replaceAll(base, '') : item));
  }
  return null;
}

/** `_get_title_from_url` (link_tracker.py:148-154): og_title, else the URL. */
export function titleFromPreview(
  url: string,
  preview?: { readonly og_title?: string | false } | null,
): string {
  return preview?.og_title ? preview.og_title : url;
}

export type TrackerUniqueKey = readonly [
  string | false,
  number | string | false,
  number | string | false,
  number | string | false,
  string | false,
  string | false,
];

/** Values of the six unique fields, already resolved to plain values. */
export interface TrackerUnicityValues {
  readonly url: string | false;
  readonly campaignId?: number | string | false | null;
  readonly mediumId?: number | string | false | null;
  readonly sourceId?: number | string | false | null;
  /** Formatted as `model,id`. */
  readonly utmReference?: string | false | null;
  readonly label?: string | false | null;
  readonly campaignName?: string | false | null;
  readonly mediumName?: string | false | null;
  readonly sourceName?: string | false | null;
  /** Display value of the reference, for the error tuple. */
  readonly utmReferenceLabel?: string | false | null;
}

/** `_format_value` (link_tracker.py:159-162) as a plain tuple. */
export function trackerUniqueKey(values: TrackerUnicityValues): TrackerUniqueKey {
  return [
    values.url || false,
    values.campaignId || false,
    values.mediumId || false,
    values.sourceId || false,
    values.utmReference || false,
    values.label || false,
  ];
}

export interface UnicityCheckPlan {
  readonly duplicates: readonly TrackerUnicityValues[];
  readonly error: string | null;
}

function pythonStringRepr(value: string): string {
  if (!value.includes("'")) return `'${value}'`;
  if (!value.includes('"')) return `"${value}"`;
  return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
}

function pythonValueRepr(value: string | false): string {
  return value === false ? 'False' : pythonStringRepr(value);
}

function pythonTupleRepr(values: readonly (string | false)[]): string {
  return `(${values.map(pythonValueRepr).join(', ')})`;
}

/**
 * `_check_unicity` (link_tracker.py:156-194) after the search: the search
 * returns the potential duplicates, and every repeated combination after the
 * first is a duplicate. The message is Odoo's English one; Odoo raises it as a
 * UserError and the caller does the same with `error`.
 */
export function planUnicityCheck(
  potentialDuplicates: readonly TrackerUnicityValues[],
): UnicityCheckPlan {
  const seen = new Set<string>();
  const duplicates: TrackerUnicityValues[] = [];
  for (const tracker of potentialDuplicates) {
    const key = JSON.stringify(trackerUniqueKey(tracker));
    if (seen.has(key)) duplicates.push(tracker);
    else seen.add(key);
  }
  if (!duplicates.length) return { duplicates, error: null };

  const lines = duplicates.map((tracker) =>
    pythonTupleRepr([
      tracker.url || false,
      tracker.campaignName || false,
      tracker.mediumName || false,
      tracker.sourceName || false,
      tracker.utmReferenceLabel || false,
      tracker.label || '""',
    ]),
  );
  const error =
    'Combinations of Link Tracker values (URL, campaign, medium, source, reference, and label) must be unique.\n' +
    `The following combinations are already used: \n- ${lines.join('\n- ')}`;
  return { duplicates, error };
}

export interface TrackerCreateOptions {
  /** `_get_title_from_url`; defaults to its own fallback, the URL. */
  readonly titleFromUrl?: (url: string) => string;
}

/**
 * `create` (link_tracker.py:196-226) for the values of one tracker: require a
 * URL, refuse a link to the current page, make the URL absolute, fill the
 * title and force absent UTM fields to False so cookies cannot set them.
 * The insert and the random code creation are the caller's.
 */
export function planTrackerCreate(
  vals: TrackerVals,
  options: TrackerCreateOptions = {},
): TrackerVals {
  const planned: TrackerVals = { ...vals };
  if (typeof planned.url !== 'string') {
    throw new LinkTrackerError(
      'missing-url',
      'Creating a Link Tracker without URL is not possible',
    );
  }
  const url = planned.url;
  if (url.startsWith('?') || url.startsWith('#')) {
    throw new LinkTrackerError(
      'loop-url',
      `“${url}” is not a valid link, links cannot redirect to the current page.`,
    );
  }
  const normalizedUrl = validateUrl(url);
  planned.url = normalizedUrl;
  if (!planned.title) {
    planned.title = (options.titleFromUrl ?? ((value: string) => value))(normalizedUrl);
  }
  for (const field of TRACKING_FIELDS) {
    if (!(field.fieldName in planned)) planned[field.fieldName] = false;
  }
  return planned;
}

/**
 * `_compute_code`/`_inverse_code` (link_tracker.py:101-112): both use the
 * newest code record (`order='id DESC', limit=1`). Given those records, this
 * returns the newest, or null when the search found none.
 */
export function latestCodeRecord<T extends { readonly id: number }>(
  records: readonly T[],
): T | null {
  let latest: T | null = null;
  for (const record of records) {
    if (latest === null || record.id > latest.id) latest = record;
  }
  return latest;
}

export type RecentLinksPlan =
  | {
      readonly kind: 'search';
      readonly domain: readonly unknown[];
      readonly order: string;
      readonly limit: number;
    }
  | { readonly kind: 'error'; readonly message: string };

/** `recent_links` (link_tracker.py:324-333): the search or the error. */
export function planRecentLinks(filter: string, limit: number): RecentLinksPlan {
  switch (filter) {
    case 'newest':
      return { kind: 'search', domain: [], order: 'create_date DESC, id DESC', limit };
    case 'most-clicked':
      return {
        kind: 'search',
        domain: [['count', '!=', 0]],
        order: 'count DESC, id DESC',
        limit,
      };
    case 'recently-used':
      return {
        kind: 'search',
        domain: [['count', '!=', 0]],
        order: 'write_date DESC, id DESC',
        limit,
      };
    default:
      return { kind: 'error', message: "This filter doesn't exist." };
  }
}
