// Pure ports of the UTM name-uniqueness helpers.
// Sources: odoo-old/addons/utm/models/
//   utm_mixin.py
//     _get_unique_names     :132-191
//     _split_name_and_count :193-207
//   utm_campaign.py
//     _compute_name :36-42
//     create        :44-53
//   utm_medium.py create :22-27
//   utm_source.py create :18-23
// The ORM search that feeds existing names (Domain.OR of name ilike, the
// utm_check_skip_record_ids exclusion and search_read) and every write stay in
// the caller. Functions here only decide the names.

/** Odoo's `(.*)\s+\[([0-9]+)\]`, anchored at the start like Python's re.match. */
const NAME_COUNTER = /^(.*)\s+\[([0-9]+)\]/;

/**
 * `_split_name_and_count` (utm_mixin.py:193-207): split "Medium [1234]" into
 * ["Medium", 1234]; a name without a counter keeps its whole value and 1.
 * Python's `name or ''` maps false values to the empty string.
 */
export function splitNameAndCount(name: string | false | null | undefined): [string, number] {
  const value = name || '';
  const match = value.match(NAME_COUNTER);
  if (match) {
    return [match[1], Number(match[2] || '1')];
  }
  return [value, 1];
}

/**
 * The base names `_get_unique_names` removes counters from (utm_mixin.py:151-152):
 * the terms of the `name ilike` search domain. A set in Odoo; the order here is
 * the first appearance in `names` so callers build a deterministic domain.
 */
export function uniqueNameSearchTerms(
  names: readonly (string | false | null | undefined)[],
): string[] {
  return [...new Set(names.map((name) => splitNameAndCount(name)[0]))];
}

/**
 * `_get_unique_names` (utm_mixin.py:132-191) after the search: given the names
 * requested in one create call and the existing names the caller's search
 * returned, append counters so each result is unique. A falsy name yields
 * `false`, as Odoo appends `False`. Counter generators are shared per base
 * name, so holes left by deleted records are filled in order.
 *
 * `existingNames` is Odoo's `existing_names` set: every record name matching
 * the ilike search, already excluding `utm_check_skip_record_ids`. Passing a
 * superset is equivalent because only names equal to a base or prefixed with
 * `${base} [` are counted.
 */
export function getUniqueNames(
  names: readonly (string | false | null | undefined)[],
  existingNames: Iterable<string>,
): (string | false)[] {
  const existing = [...existingNames];
  const usedCounters = new Map<string, Set<number>>();
  for (const base of uniqueNameSearchTerms(names)) {
    const counters = new Set<number>();
    for (const existingName of existing) {
      if (existingName === base || existingName.startsWith(`${base} [`)) {
        counters.add(splitNameAndCount(existingName)[1]);
      }
    }
    usedCounters.set(base, counters);
  }

  // defaultdict(lambda: itertools.count(1)) (utm_mixin.py:171): one running
  // counter per base name, shared by all names of this call.
  const currentCounters = new Map<string, number>();
  const result: (string | false)[] = [];
  for (const name of names) {
    if (!name) {
      result.push(false);
      continue;
    }

    const [base, askedCounter] = splitNameAndCount(name);
    const existingCounters = usedCounters.get(base) ?? new Set<number>();
    let count: number;
    if (askedCounter && !existingCounters.has(askedCounter)) {
      count = askedCounter;
    } else {
      let next = currentCounters.get(base) ?? 0;
      do {
        next += 1;
      } while (existingCounters.has(next));
      currentCounters.set(base, next);
      count = next;
    }
    existingCounters.add(count);
    result.push(count > 1 ? `${base} [${count}]` : base);
  }
  return result;
}

/**
 * `utm.campaign._compute_name` (utm_campaign.py:36-42): unique campaign names
 * derived from titles, with the record itself excluded from the search by the
 * caller (`utm_check_skip_record_ids`). Odoo assigns the result to `name`.
 */
export function computeCampaignNames(
  titles: readonly (string | false | null | undefined)[],
  existingNames: Iterable<string>,
): (string | false)[] {
  return getUniqueNames(titles, existingNames);
}

export interface CampaignCreateValues {
  title?: string;
  name?: string;
}

/**
 * The pure body of `utm.campaign.create` (utm_campaign.py:44-53): a missing
 * title falls back to the given name, then the name is replaced by its unique
 * form only when that form is truthy.
 */
export function planCampaignCreate(
  valsList: readonly CampaignCreateValues[],
  existingNames: Iterable<string>,
): CampaignCreateValues[] {
  const prepared = valsList.map((vals) => ({ ...vals }));
  for (const vals of prepared) {
    if (!vals.title && vals.name) {
      vals.title = vals.name;
    }
  }
  const newNames = getUniqueNames(
    prepared.map((vals) => vals.name),
    existingNames,
  );
  prepared.forEach((vals, index) => {
    const newName = newNames[index];
    if (newName) {
      vals.name = newName;
    }
  });
  return prepared;
}

/**
 * The pure body shared by `utm.medium.create` (utm_medium.py:22-27) and
 * `utm.source.create` (utm_source.py:18-23): unlike campaigns, the unique name
 * is assigned unconditionally, so a falsy result stays falsy.
 */
export function planNamedCreate(
  names: readonly (string | false | null | undefined)[],
  existingNames: Iterable<string>,
): (string | false)[] {
  return getUniqueNames(names, existingNames);
}
