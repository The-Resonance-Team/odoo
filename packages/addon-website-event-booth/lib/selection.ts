// Pure ports of website_event_booth's booth selection and availability.
// Source: odoo-old/addons/website_event_booth/controllers/event_booth.py
// (pinned 67611077d3ee):
//   event_booth_register    :26-36  (redirect URL)
//   _get_requested_booths   :92-101
//   _prepare_booth_main_values :120-133
//   check_booths_availability :172-179
//   get_booth_category_available_booths :181-192
// The searches, the browse and the HTTP layer stay in the caller.

/** A search domain: Odoo's list of (field, operator, value) triples. */
export type BoothDomain = readonly (readonly [string, string, unknown])[];

/** The values `_prepare_booth_main_values` builds (event_booth.py:120-133). */
export interface BoothMainValuesInput {
  /** event_booth_category_available_ids, in recordset order. */
  readonly availableBoothCategoryIds: readonly bigint[];
  /** The parsed booth_category_id query value; null when absent. */
  readonly boothCategoryId: bigint | null;
  /** The raw booth_ids query string, as the template and JS read it. */
  readonly boothIds: string | null;
}

export interface BoothMainValues {
  readonly availableBoothCategoryIds: readonly bigint[];
  readonly selectedBoothCategoryId: bigint | null;
  readonly selectedBoothIds: string | null;
}

/**
 * `_prepare_booth_main_values` (event_booth.py:120-133): the chosen available
 * category, else the first available one, else none. The booth ids are kept
 * only when the requested category is the chosen one and the ids are set; the
 * empty recordset id is False, so "no category requested" equals "nothing
 * chosen" and keeps the ids, like Odoo's False == False.
 */
export function computeBoothMainValues(input: BoothMainValuesInput): BoothMainValues {
  const chosenBoothCategoryId =
    input.availableBoothCategoryIds.find((id) => id === input.boothCategoryId) ?? null;
  const defaultBoothCategoryId = input.availableBoothCategoryIds[0] ?? null;
  return {
    availableBoothCategoryIds: input.availableBoothCategoryIds,
    selectedBoothCategoryId: chosenBoothCategoryId ?? defaultBoothCategoryId,
    selectedBoothIds:
      input.boothCategoryId === chosenBoothCategoryId && input.boothIds ? input.boothIds : null,
  };
}

/**
 * The search domain of `_get_requested_booths` (event_booth.py:94-98), in
 * Odoo's order.
 */
export function requestedBoothsDomain(eventId: bigint, boothIds: readonly bigint[]): BoothDomain {
  return [
    ['event_id', '=', eventId],
    ['state', '=', 'available'],
    ['id', 'in', boothIds],
  ];
}

/** One event.booth, reduced to what the requested-booth check reads. */
export interface FoundBooth {
  readonly id: bigint;
  readonly boothCategoryId: bigint | null;
}

export interface RequestedBoothsInput {
  readonly requestedIds: readonly bigint[];
  /** The search result, in search order (event.booth defaults to id order). */
  readonly foundBooths: readonly FoundBooth[];
}

export interface RequestedBoothsResult {
  readonly valid: boolean;
  readonly booths: readonly FoundBooth[];
}

/**
 * `_get_requested_booths` (event_booth.py:92-101): the found booths are kept
 * only when their ids equal the requested list exactly (same order) and they
 * share a single non-empty booth category. Odoo's many2one union drops empty
 * values, so a booth without a category does not raise the category count.
 * An invalid selection is the empty recordset.
 */
export function planRequestedBooths(input: RequestedBoothsInput): RequestedBoothsResult {
  const foundIds = input.foundBooths.map((booth) => booth.id);
  const sameIds =
    foundIds.length === input.requestedIds.length &&
    foundIds.every((id, index) => id === input.requestedIds[index]);
  const categoryIds = new Set(
    input.foundBooths
      .map((booth) => booth.boothCategoryId)
      .filter((categoryId): categoryId is bigint => categoryId !== null),
  );
  if (!sameIds || categoryIds.size !== 1) {
    return { valid: false, booths: [] };
  }
  return { valid: true, booths: input.foundBooths };
}

/** One browsed booth, reduced to availability. */
export interface BoothAvailabilityRef {
  readonly id: bigint;
  readonly isAvailable: boolean;
}

/**
 * The payload of `check_booths_availability` (event_booth.py:172-179): no
 * requested id answers the empty dict, otherwise the unavailable ids in browse
 * order. The JS reads data.unavailable_booths.length, so the empty answer has
 * no key at all.
 */
export interface BoothAvailabilityResult {
  readonly unavailable_booths?: readonly bigint[];
}

export function computeUnavailableBooths(
  requestedIds: readonly bigint[],
  booths: readonly BoothAvailabilityRef[],
): BoothAvailabilityResult {
  if (requestedIds.length === 0) {
    return {};
  }
  return {
    unavailable_booths: booths.filter((booth) => !booth.isAvailable).map((booth) => booth.id),
  };
}

/** The JSON-RPC rows of `get_booth_category_available_booths` (event_booth.py:189-192). */
export interface BoothChoice {
  readonly id: bigint;
  readonly name: string | null;
}

/** `get_booth_category_available_booths` maps each booth to its id and name. */
export function boothChoiceValues(booths: readonly BoothChoice[]): readonly BoothChoice[] {
  return booths.map((booth) => ({ id: booth.id, name: booth.name }));
}

/**
 * The search domain of `get_booth_category_available_booths`
 * (event_booth.py:183-187), in Odoo's order.
 */
export function availableBoothsDomain(eventId: bigint, boothCategoryId: bigint): BoothDomain {
  return [
    ['event_id', '=', eventId],
    ['booth_category_id', '=', boothCategoryId],
    ['state', '=', 'available'],
  ];
}

/**
 * The redirect of `event_booth_register` (event_booth.py:33-36): the form path
 * of the event with the booth ids joined by a comma and the category, URL
 * encoded in dict order like werkzeug.urls.url_encode.
 */
export function buildBoothRegisterFormUrl(
  eventId: bigint,
  boothIds: readonly string[],
  boothCategoryId: bigint,
): string {
  const params: readonly (readonly [string, string])[] = [
    ['booth_ids', boothIds.join(',')],
    ['booth_category_id', boothCategoryId.toString()],
  ];
  const query = params
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return `/event/${eventId}/booth/register_form?${query}`;
}
