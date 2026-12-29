// Pure ports of the mailing.contact <-> res.partner matching helpers.
// Source: odoo-old/addons/mass_mailing/models/mailing_contact.py
//   _from_partners_get_create_vals :429-439
//   _from_partners_get_match_unique_field_names :441-442
//   _get_sort_key            :444-466
//   _is_partner_compatible   :468-476
//   _matching_keys           :387-394 (inner function)
//   _compute_mailing_contact_id selection (res_partner.py:20-42)
// Searches, recordsets and writes stay with the caller.

import type { ContactSubscriptionLike } from './contacts';

export type MailingContactFieldValues = Readonly<Record<string, string | false | null | undefined>>;

/**
 * `_is_partner_compatible` (mailing_contact.py:468-476): the number of match
 * fields set on both sides and equal, or 0 on any difference or no partner.
 */
export function isPartnerCompatible(input: {
  contact: MailingContactFieldValues;
  partner: MailingContactFieldValues | null | false;
  matchFields: readonly string[];
}): number {
  if (!input.partner) {
    return 0;
  }
  const setOnBoth: [string, string][] = [];
  for (const field of input.matchFields) {
    const contactValue = input.contact[field];
    const partnerValue = input.partner[field];
    if (contactValue && partnerValue) {
      setOnBoth.push([String(contactValue), String(partnerValue)]);
    }
  }
  if (setOnBoth.length > 0 && setOnBoth.every(([left, right]) => left === right)) {
    return setOnBoth.length;
  }
  return 0;
}

/**
 * `_matching_keys` (mailing_contact.py:387-394): every non-all-false
 * combination of a record's match values, the value or False per field.
 */
export function matchingKeys(
  record: MailingContactFieldValues,
  matchFields: readonly string[],
): string[][] {
  let combinations: (string | false)[][] = [[]];
  for (const field of matchFields) {
    const value = record[field];
    const options: (string | false)[] = value ? [String(value), false] : [false];
    combinations = combinations.flatMap((combination) =>
      options.map((option) => [...combination, option]),
    );
  }
  return combinations
    .filter((combination) => combination.some(Boolean))
    .map((combination) => combination.filter((value): value is string => Boolean(value)));
}

/**
 * `_get_sort_key` (mailing_contact.py:444-466): the preferred-contact key.
 * Higher tuples win: opted out of the active list, subscribed to it, active
 * subscription count, partner match count, id.
 */
export function getSortKey(input: {
  subscriptions: readonly ContactSubscriptionLike[];
  listId: number | null;
  partnerMatches: number;
  id: number;
}): [boolean, boolean, number, number, number] {
  let isOnActiveList = false;
  let isOptedOutOnActiveList = false;
  let activeSubscriptionCount = 0;
  for (const subscription of input.subscriptions) {
    activeSubscriptionCount += subscription.optOut ? 0 : 1;
    if (input.listId !== null && subscription.listId === input.listId) {
      isOnActiveList = true;
      isOptedOutOnActiveList ||= subscription.optOut;
    }
  }
  return [
    isOptedOutOnActiveList,
    isOnActiveList,
    activeSubscriptionCount,
    input.partnerMatches,
    input.id,
  ];
}

export interface PartnerLike {
  readonly id: number;
  readonly name: string | false;
  readonly email: string | false;
  readonly emailNormalized: string | false;
  readonly countryId: number | false;
  readonly parentId: number | false;
  readonly parentName: string | false;
  readonly parentCountryId: number | false;
  readonly categoryIds: readonly number[];
}

/** `_from_partners_get_create_vals` (mailing_contact.py:429-439). */
export function fromPartnersGetCreateVals(partner: PartnerLike): Record<string, unknown> {
  return {
    company_name: partner.parentName || false,
    country_id: partner.countryId || partner.parentCountryId || false,
    email: partner.email,
    email_normalized: partner.emailNormalized,
    name: partner.name,
    partner_id: partner.id,
    tag_ids: partner.categoryIds,
  };
}

/** `_from_partners_get_match_unique_field_names` (mailing_contact.py:441-442). */
export function getMatchUniqueFieldNames(): string[] {
  return ['email_normalized'];
}

/**
 * `_compute_mailing_contact_id` selection (res_partner.py:20-42): the highest
 * sort key among the partner's contacts, voided when an active list is set
 * and the best contact has no subscription to it.
 */
export function selectBestMailingContact(input: {
  contacts: readonly { id: number; sortKey: readonly unknown[] }[];
  activeListId: number | null;
  subscribingContactIds: ReadonlySet<number>;
}): number | null {
  if (input.contacts.length === 0) {
    return null;
  }
  const sorted = [...input.contacts].sort((left, right) =>
    compareTuples(left.sortKey, right.sortKey),
  );
  const best = sorted[sorted.length - 1].id;
  if (input.activeListId !== null && !input.subscribingContactIds.has(best)) {
    return null;
  }
  return best;
}

/** Python tuple comparison: booleans as numbers, mixed types by string. */
export function compareTuples(left: readonly unknown[], right: readonly unknown[]): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const first = left[index];
    const second = right[index];
    if (first === second) {
      continue;
    }
    if (typeof first === 'number' && typeof second === 'number') {
      return first - second;
    }
    if (typeof first === 'boolean' && typeof second === 'boolean') {
      return Number(first) - Number(second);
    }
    return String(first) < String(second) ? -1 : 1;
  }
  return left.length - right.length;
}
