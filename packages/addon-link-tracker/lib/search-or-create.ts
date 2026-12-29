// Pure port of link.tracker.search_or_create
// (addons/link_tracker/models/link_tracker.py:228-291).
// The ORM search, create and browse become a plain-value store interface;
// keys, domains and ordering are the values Odoo builds.

import { LinkTrackerError } from './errors';
import { LINK_TRACKER_UNIQUE_FIELDS } from './fields';
import type { TrackerVals } from './link-tracker';
import { validateUrl } from './url';

export type TrackerKeyValue = string | number | false;
export type TrackerKey = readonly [
  TrackerKeyValue,
  TrackerKeyValue,
  TrackerKeyValue,
  TrackerKeyValue,
  TrackerKeyValue,
  TrackerKeyValue,
];

/** A many2one value: its id, a record-like `{ id }`, or nothing. */
function recordId(value: unknown): TrackerKeyValue {
  if (!value) return false;
  if (typeof value === 'number' || typeof value === 'string') return value;
  if (typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id;
    if (typeof id === 'number') return id;
  }
  return false;
}

/** A reference value: `model,id`, from a record-like value or a string. */
function referenceId(value: unknown): TrackerKeyValue {
  if (!value) return false;
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (typeof value === 'object') {
    const record = value as { id?: unknown; model?: unknown; _name?: unknown };
    const model = typeof record.model === 'string' ? record.model : record._name;
    if (typeof model === 'string' && typeof record.id === 'number') {
      return `${model},${record.id}`;
    }
  }
  return false;
}

function truthy(value: unknown): TrackerKeyValue {
  return value ? (value as TrackerKeyValue) : false;
}

/** `_format_key` (link_tracker.py:235-254) for one values dictionary. */
export function trackerKey(vals: TrackerVals): TrackerKey {
  const key = LINK_TRACKER_UNIQUE_FIELDS.map((field) => {
    switch (field) {
      case 'campaign_id':
      case 'medium_id':
      case 'source_id':
        return recordId(vals[field]);
      case 'utm_reference':
        return referenceId(vals[field]);
      default:
        return truthy(vals[field]);
    }
  });
  return key as unknown as TrackerKey;
}

/** A stable map key for a tracker key (Odoo tuples are hashable). */
export function serializeTrackerKey(key: TrackerKey): string {
  return JSON.stringify(key);
}

export type TrackerDomainCondition =
  | readonly [string, '=', TrackerKeyValue]
  | readonly [string, 'in', readonly (string | false)[]];

/** `_format_key_domain` (link_tracker.py:256-262): label keeps False and ''. */
export function trackerKeyDomain(key: TrackerKey): TrackerDomainCondition[] {
  return LINK_TRACKER_UNIQUE_FIELDS.map((field, index) => {
    const value = key[index] as TrackerKeyValue;
    if (field === 'label' && !value) {
      return [field, 'in', [false, '']] as const;
    }
    return [field, '=', value] as const;
  });
}

export interface SearchOrCreatePlan {
  /** Values after URL validation and missing unique fields set to False. */
  readonly normalized: readonly TrackerVals[];
  /** One key per input, in input order (duplicates kept). */
  readonly keys: readonly TrackerKey[];
  /** Distinct keys in first-seen order, the keys the OR search covers. */
  readonly uniqueKeys: readonly TrackerKey[];
  readonly domains: readonly (readonly TrackerDomainCondition[])[];
}

/**
 * `search_or_create` (link_tracker.py:228-291) before the search: normalize
 * every values dict and build the keys and OR domains. A missing URL raises
 * immediately; `?`/`#` URLs are collected in a set and raised together, as
 * Odoo joins them into one UserError. A non-list input is accepted as one item
 * (Odoo's deprecated usage).
 */
export function planSearchOrCreate(
  input: TrackerVals | readonly TrackerVals[],
  defaults: TrackerVals = {},
): SearchOrCreatePlan {
  const valsList: readonly TrackerVals[] = Array.isArray(input) ? input : [input];
  const errors = new Set<string>();
  const normalized: TrackerVals[] = [];
  for (const vals of valsList) {
    if (typeof vals.url !== 'string') {
      throw new LinkTrackerError(
        'missing-url',
        'Creating a Link Tracker without URL is not possible',
      );
    }
    const planned: TrackerVals = { ...defaults, ...vals };
    const url = vals.url;
    if (url.startsWith('?') || url.startsWith('#')) {
      errors.add(`“${url}” is not a valid link, links cannot redirect to the current page.`);
    }
    planned.url = validateUrl(url);
    for (const field of LINK_TRACKER_UNIQUE_FIELDS) {
      if (!planned[field]) planned[field] = false;
    }
    normalized.push(planned);
  }
  if (errors.size) {
    const messages = [...errors];
    throw new LinkTrackerError('loop-url', messages.join('\n'), messages);
  }

  const keys = normalized.map(trackerKey);
  const uniqueKeys: TrackerKey[] = [];
  const seen = new Set<string>();
  for (const key of keys) {
    const serialized = serializeTrackerKey(key);
    if (!seen.has(serialized)) {
      seen.add(serialized);
      uniqueKeys.push(key);
    }
  }
  return { normalized, keys, uniqueKeys, domains: uniqueKeys.map(trackerKeyDomain) };
}

/**
 * The create half of `search_or_create` (link_tracker.py:277-286): for each
 * key not found, the first input index with that key is created; later
 * duplicates reuse it. Odoo compares the number of distinct keys with the
 * number of found records; the port checks the keys themselves, equivalent
 * while the unique constraint holds.
 */
export function planTrackerCreations(
  keys: readonly TrackerKey[],
  foundKeys: Iterable<TrackerKey>,
): number[] {
  const seen = new Set([...foundKeys].map(serializeTrackerKey));
  const indices: number[] = [];
  for (const [index, key] of keys.entries()) {
    const serialized = serializeTrackerKey(key);
    if (seen.has(serialized)) continue;
    seen.add(serialized);
    indices.push(index);
  }
  return indices;
}

/** `browse([map[key].id for vals in vals_list])` (link_tracker.py:290-291). */
export function resolveSearchOrCreate(
  keys: readonly TrackerKey[],
  idByKey: ReadonlyMap<string, number>,
): number[] {
  return keys.map((key) => {
    const serialized = serializeTrackerKey(key);
    const id = idByKey.get(serialized);
    if (id === undefined) throw new Error(`No link tracker found for key ${serialized}`);
    return id;
  });
}

export interface TrackerRecord {
  readonly id: number;
  readonly vals: TrackerVals;
}

/** The two ORM operations `search_or_create` needs, as plain values. */
export interface TrackerStore {
  search(domains: readonly (readonly TrackerDomainCondition[])[]): readonly TrackerRecord[];
  create(valsList: readonly TrackerVals[]): readonly TrackerRecord[];
}

/**
 * `search_or_create` end to end against a caller-supplied store: search the
 * OR domains, create the first occurrence of every missing key, then return
 * ids in the input order, duplicates included.
 */
export function searchOrCreateTrackers(
  input: TrackerVals | readonly TrackerVals[],
  store: TrackerStore,
  defaults: TrackerVals = {},
): number[] {
  const plan = planSearchOrCreate(input, defaults);
  const found = store.search(plan.domains);
  const idByKey = new Map(
    found.map((record) => [serializeTrackerKey(trackerKey(record.vals)), record.id]),
  );
  const createIndices = planTrackerCreations(
    plan.keys,
    found.map((record) => trackerKey(record.vals)),
  );
  const created = createIndices.length
    ? store.create(createIndices.map((index) => plan.normalized[index] as TrackerVals))
    : [];
  for (const record of created) {
    idByKey.set(serializeTrackerKey(trackerKey(record.vals)), record.id);
  }
  return resolveSearchOrCreate(plan.keys, idByKey);
}
