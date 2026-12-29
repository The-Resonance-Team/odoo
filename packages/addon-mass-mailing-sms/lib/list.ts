// Pure ports of Odoo 20 mass_mailing_sms mailing.list decisions.
// Source: addons/mass_mailing_sms/models/mailing_list.py

export interface MailingSubscriptionLike {
  readonly contactId: bigint;
  readonly optOut: boolean;
}

/**
 * `_mailing_get_opt_out_list_sms` (mailing_list.py:85-99):
 * opt-out on one list but not on another means send anyway.
 * Returns contact ids that are opted out and not opted in anywhere.
 */
export function mailingGetOptOutListSms(
  subscriptions: readonly MailingSubscriptionLike[],
): bigint[] {
  const optOut = new Set<bigint>();
  const optIn = new Set<bigint>();
  for (const sub of subscriptions) {
    if (sub.optOut) {
      optOut.add(sub.contactId);
    } else {
      optIn.add(sub.contactId);
    }
  }
  return [...optOut].filter((id) => !optIn.has(id));
}

/**
 * `action_view_contacts_sms` (mailing_list.py:26-29) adds the valid-SMS
 * recipient filter to the contacts action context.
 */
export function contactsSmsContext<T extends Record<string, unknown>>(
  context: T,
): T & { searchDefaultFilterValidSmsRecipient: number } {
  return { ...context, searchDefaultFilterValidSmsRecipient: 1 };
}

/**
 * `action_send_mailing_sms` (mailing_list.py:31-46) context values.
 */
export function sendMailingSmsContext(input: {
  readonly contactListIds: readonly number[];
  readonly mailingModelId: number;
}): {
  defaultContactListIds: readonly number[];
  defaultModelId: number;
  defaultMailingType: 'sms';
} {
  return {
    defaultContactListIds: input.contactListIds,
    defaultModelId: input.mailingModelId,
    defaultMailingType: 'sms',
  };
}

/** Extra field names selected for mailing list SMS recipient export. */
export const MAILING_LIST_SMS_SELECT_FIELDS = ['phone_sanitized', 'mobile'] as const;
