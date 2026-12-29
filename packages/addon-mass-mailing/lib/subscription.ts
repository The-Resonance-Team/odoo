// Pure ports of the mailing subscription decisions.
// Source: odoo-old/addons/mass_mailing/models/mailing_subscription.py
//   _compute_opt_out_datetime :42-46, create :48-53, write :55-58
// Source: odoo-old/addons/mass_mailing/models/mailing_list.py
//   _update_subscription_from_email :332-415 (list switching and message)
// Source: odoo-old/addons/mass_mailing/wizard/mailing_contact_to_list.py
//   _action_add_res_partners :60-117, _get_no_contact_details_message :119-120,
//   _add_contacts_to_mailing_list :122-137
// Source: odoo-old/addons/mass_mailing/controllers/main.py
//   _mailing_unsubscribe_from_list :183-203,
//   _prepare_mailing_subscription_values :239-303
// Writes, message_post and searches stay with the caller.

export interface SubscriptionLike {
  readonly listId: number;
  readonly optOut: boolean;
}

/** `_compute_opt_out_datetime` (mailing_subscription.py:42-46): now when opted out. */
export function computeOptOutDatetime(optOut: boolean, now: Date): Date | false {
  return optOut ? now : false;
}

export interface SubscriptionValues {
  opt_out?: boolean;
  opt_out_datetime?: Date | string | false | null;
  opt_out_reason_id?: number | false | null;
  [key: string]: unknown;
}

/**
 * `create`/`write` normalization (mailing_subscription.py:48-58): a
 * subscription with an opt-out date or reason is opted out.
 */
export function normalizeSubscriptionValues(values: SubscriptionValues): SubscriptionValues {
  if (values.opt_out_datetime || values.opt_out_reason_id) {
    return { ...values, opt_out: true };
  }
  return { ...values };
}

/** The note body of `_update_subscription_from_email` (mailing_list.py:395-404). */
export function subscriptionUpdateMessage(input: {
  contactName: string;
  listNames: readonly string[];
  optOut: boolean;
}): string {
  const action = input.optOut ? 'unsubscribed from' : 'subscribed to';
  const items = input.listNames.map((name) => `<li>${name}</li>`).join('');
  return `<p>${input.contactName} ${action} the following mailing list(s)</p><ul>${items}</ul>`;
}

export interface SubscriptionSwitchPlan {
  /** Subscriptions to flip from opted in to opted out. */
  readonly optOutListIds: number[];
  /** Subscriptions to flip from opted out to opted in. */
  readonly optInListIds: number[];
  /** Lists without any subscription for the contact. */
  readonly missingListIds: number[];
  /** Lists that changed, used in the note. */
  readonly updatedListIds: number[];
  readonly action: 'subscribe' | 'unsubscribe' | null;
}

/**
 * `_update_subscription_from_email` switching for one contact
 * (mailing_list.py:351-415): opting out flips opted-in subscriptions of the
 * target lists; opting in flips opted-out ones and creates missing ones.
 */
export function planSubscriptionSwitch(input: {
  optOut: boolean;
  subscriptions: readonly SubscriptionLike[];
  targetListIds: readonly number[];
}): SubscriptionSwitchPlan {
  if (input.optOut) {
    const optOutListIds = input.subscriptions
      .filter((sub) => !sub.optOut && input.targetListIds.includes(sub.listId))
      .map((sub) => sub.listId);
    return {
      optOutListIds,
      optInListIds: [],
      missingListIds: [],
      updatedListIds: optOutListIds,
      action: optOutListIds.length > 0 ? 'unsubscribe' : null,
    };
  }
  const subscriptions = input.subscriptions.filter((sub) =>
    input.targetListIds.includes(sub.listId),
  );
  const optInListIds = subscriptions.filter((sub) => sub.optOut).map((sub) => sub.listId);
  const missingListIds = input.targetListIds.filter(
    (listId) => !subscriptions.some((sub) => sub.listId === listId),
  );
  const updatedListIds = [...optInListIds, ...missingListIds];
  return {
    optOutListIds: [],
    optInListIds,
    missingListIds,
    updatedListIds,
    action: updatedListIds.length > 0 ? 'subscribe' : null,
  };
}

/**
 * `_add_contacts_to_mailing_list` (mailing_contact_to_list.py:122-137):
 * contacts without a subscription are added; already subscribed opted-out
 * contacts are counted.
 */
export function planContactListAdd(input: {
  contactIds: readonly number[];
  subscribedContactIds: ReadonlySet<number>;
  optedOutContactIds: ReadonlySet<number>;
}): { toAddIds: number[]; optedOutCount: number } {
  const withSubscription = input.contactIds.filter((id) => input.subscribedContactIds.has(id));
  return {
    toAddIds: input.contactIds.filter((id) => !input.subscribedContactIds.has(id)),
    optedOutCount: withSubscription.filter((id) => input.optedOutContactIds.has(id)).length,
  };
}

/** `_get_no_contact_details_message` (mailing_contact_to_list.py:119-120). */
export function noContactDetailsMessage(count: number): string {
  return `${count} ignored (no email)`;
}

/**
 * The notification parts of `_action_add_res_partners`
 * (mailing_contact_to_list.py:68-86): added, already subscribed, opted out
 * and ignored counts, and the notification type.
 */
export function computeContactToListMessage(input: {
  nbAdded: number;
  nbAlreadyInAll: number;
  nbOptOut: number;
  nbNoDetails: number;
}): { parts: string[]; notificationType: 'success' | 'info' } {
  const parts = [`${input.nbAdded} added`];
  const notificationType = input.nbAdded ? 'success' : 'info';
  if (input.nbAlreadyInAll) {
    parts.push(`${input.nbAlreadyInAll} already subscribed`);
  }
  if (input.nbOptOut) {
    parts.push(`${input.nbOptOut} opted out`);
  }
  if (input.nbNoDetails) {
    parts.push(noContactDetailsMessage(input.nbNoDetails));
  }
  return { parts, notificationType };
}

/**
 * The unsubscribed-list label of `_mailing_unsubscribe_from_list`
 * (controllers/main.py:188-197): hidden lists are not named.
 */
export function unsubscribedListName(input: {
  listNames: readonly string[];
  publicFlags: readonly boolean[];
}): string {
  if (input.publicFlags.every((isPublic) => !isPublic)) {
    return 'You are no longer part of our mailing list(s).';
  }
  if (input.listNames.length === 1) {
    return `You are no longer part of the ${input.listNames[0]} mailing list.`;
  }
  const publicNames = input.listNames.filter((_name, index) => input.publicFlags[index]);
  return `You are no longer part of the ${publicNames.join(', ')} mailing list.`;
}

export interface SubscriptionListInfo {
  readonly listId: number;
  readonly optOut: boolean;
  readonly listIsPublic: boolean;
  readonly listActive: boolean;
}

/**
 * The list partition of `_prepare_mailing_subscription_values`
 * (controllers/main.py:250-259): opted-in public lists, then opted-out lists
 * that are not opted in, both restricted to active lists.
 */
export function partitionSubscriptionLists(subscriptions: readonly SubscriptionListInfo[]): {
  listsOptin: number[];
  listsOptout: number[];
} {
  const listsOptin = [
    ...new Set(
      subscriptions
        .filter((sub) => !sub.optOut && sub.listIsPublic && sub.listActive)
        .map((sub) => sub.listId),
    ),
  ];
  const listsOptout = [
    ...new Set(
      subscriptions
        .filter((sub) => sub.optOut && !listsOptin.includes(sub.listId) && sub.listActive)
        .map((sub) => sub.listId),
    ),
  ];
  return { listsOptin, listsOptout };
}
