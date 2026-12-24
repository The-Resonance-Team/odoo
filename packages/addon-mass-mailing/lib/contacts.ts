// Pure ports of mailing.contact matching, sorting and create decisions.
// Source: odoo-old/addons/mass_mailing/models/mailing_contact.py
//   _compute_name            :97-102
//   _compute_opt_out         :104-112
//   _get_context_active_list_id :114-121
//   _search_opt_out          :83-95
//   create                   :162-223
//   _from_partners           :330-385
//   _from_partners_get_create_vals :429-439
//   _from_partners_get_match_unique_field_names :441-442
//   _get_sort_key            :444-466
//   _is_partner_compatible   :468-476
//   _matching_keys           :387-394 (inner function)
// Searches, recordsets and writes stay with the caller.

/** `_compute_name` (mailing_contact.py:97-102): first and last name joined. */
export function computeName(input: {
  firstName: string | false | null;
  lastName: string | false | null;
}): string | null {
  if (input.firstName || input.lastName) {
    return [input.firstName, input.lastName].filter(Boolean).join(' ');
  }
  return null;
}

/**
 * `_get_context_active_list_id` (mailing_contact.py:114-121): the single
 * default_list_ids entry, or null.
 */
export function getContextActiveListId(
  defaultListIds: readonly number[] | number | null | undefined,
): number | null {
  if (Array.isArray(defaultListIds) && defaultListIds.length === 1) {
    return defaultListIds[0];
  }
  return null;
}

export interface ContactSubscriptionLike {
  readonly listId: number;
  readonly optOut: boolean;
}

/** `_compute_opt_out` (mailing_contact.py:104-112): opt-out of the active list only. */
export function computeOptOut(input: {
  activeListId: number | null;
  subscriptions: readonly ContactSubscriptionLike[];
}): boolean {
  if (input.activeListId === null) {
    return false;
  }
  return input.subscriptions
    .filter((subscription) => subscription.listId === input.activeListId)
    .some((subscription) => subscription.optOut);
}

/**
 * `default_get` subscription commands (mailing_contact.py:29-42): from a
 * default_list_ids context when subscription_ids is requested and empty.
 */
export function computeDefaultSubscriptionCommands(input: {
  requestedFields: readonly string[];
  currentSubscriptionIds: readonly unknown[];
  resultHasDefaultListIds: boolean;
  defaultListIds: readonly number[] | number | null | undefined;
}): [number, number, { list_id: number }][] | null {
  if (
    input.requestedFields.includes('subscription_ids') &&
    input.currentSubscriptionIds.length === 0 &&
    !input.resultHasDefaultListIds &&
    Array.isArray(input.defaultListIds)
  ) {
    return input.defaultListIds.map((listId) => [0, 0, { list_id: listId }]);
  }
  return null;
}

export type OptOutSearchPlan =
  | { kind: 'not-implemented' }
  | { kind: 'false' }
  | { kind: 'subscriptions'; listId: number };

/** `_search_opt_out` (mailing_contact.py:83-95): only `in` searches a list. */
export function planOptOutSearch(input: {
  operator: string;
  value: unknown;
  contextListIds: readonly number[] | number | null | undefined;
}): OptOutSearchPlan {
  if (input.operator !== 'in') {
    return { kind: 'not-implemented' };
  }
  const activeListId = getContextActiveListId(input.contextListIds);
  if (activeListId !== null) {
    return { kind: 'subscriptions', listId: activeListId };
  }
  return { kind: 'false' };
}

export type ListCommand = number | readonly unknown[];

/**
 * The command loop of `create` (mailing_contact.py:181-195): collect list ids
 * from integer, LINK (4) and SET (6) commands; any other command stops the
 * conversion. Returns null where Odoo's for-else would not run.
 */
export function normalizeListIdsCommands(commands: readonly ListCommand[]): number[] | null {
  let listIds: number[] = [];
  for (const command of commands) {
    if (typeof command === 'number') {
      listIds.push(command);
    } else if (!Array.isArray(command) || command.length === 0) {
      return null;
    } else if (command[0] === 4) {
      listIds.push(Number(command[1]));
    } else if (command[0] === 6) {
      listIds = [...((command[2] as readonly number[]) ?? [])];
    } else {
      return null;
    }
  }
  return listIds;
}

export type ContactCreateValues = Record<string, unknown>;

export type ContactCreatePlan =
  | { ok: true; values: ContactCreateValues[] }
  | { ok: false; error: 'both-list-ids-and-subscription-ids' };

/**
 * The pure part of `mailing.contact.create` (mailing_contact.py:162-223):
 * reject list_ids with subscription_ids, convert list_ids into subscription
 * create commands, and add the default lists to explicit subscriptions.
 * The ORM create and cache invalidation stay with the caller.
 */
export function planContactCreate(
  valsList: readonly ContactCreateValues[],
  defaultListIds: readonly number[] | number | null | undefined,
): ContactCreatePlan {
  const defaults = Array.isArray(defaultListIds) ? defaultListIds : [];
  const values = valsList.map((vals) => ({ ...vals }));
  for (const vals of values) {
    if (vals.list_ids && vals.subscription_ids) {
      return { ok: false, error: 'both-list-ids-and-subscription-ids' };
    }
  }
  for (const vals of values) {
    if (vals.list_ids) {
      const listIds = normalizeListIdsCommands(vals.list_ids as readonly ListCommand[]);
      if (listIds !== null) {
        delete vals.list_ids;
        vals.subscription_ids = [...new Set(listIds)].map((listId) => [0, 0, { list_id: listId }]);
      }
    } else if (defaults.length > 0) {
      const subscriptionIds = [...((vals.subscription_ids as unknown[][]) ?? [])];
      const currentListIds: number[] = [];
      for (const subscription of subscriptionIds) {
        if (Array.isArray(subscription) && subscription.length === 3) {
          currentListIds.push(Number((subscription[2] as Record<string, unknown>).list_id));
        }
      }
      for (const listId of defaults.filter((id) => !currentListIds.includes(id))) {
        subscriptionIds.push([0, 0, { list_id: listId }]);
      }
      vals.subscription_ids = subscriptionIds;
    }
  }
  return { ok: true, values };
}
