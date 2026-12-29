export const MAILING_CONTACT_MODEL = 'mailing.contact';
export const MAILING_LISTS_NOT_FOUND_ERROR = 'Mailing List(s) not found!';

export function cannotSubscribeToPrivateListsError(listNames: string[]): string {
  return `You cannot subscribe to the following list anymore : ${listNames.join(', ')}`;
}

export type MailingListRef = {
  id: number;
  name: string;
  isPublic: boolean;
};

export type WebsiteFormListIdsParse =
  | { ok: true; listIds: number[] }
  | { ok: false; error: string };

/**
 * Parse and validate the list_ids website form field.
 * Odoo rejects missing values and then parses comma-separated ids.
 */
export function parseWebsiteFormListIds(raw: string | null | undefined): WebsiteFormListIdsParse {
  if (!raw) {
    return { ok: false, error: MAILING_LISTS_NOT_FOUND_ERROR };
  }
  const listIds = raw
    .split(',')
    .map((part) => Number.parseInt(part.trim(), 10))
    .filter((id) => Number.isFinite(id));
  if (listIds.length === 0) {
    return { ok: false, error: MAILING_LISTS_NOT_FOUND_ERROR };
  }
  return { ok: true, listIds };
}

export function privateMailingLists(lists: MailingListRef[]): MailingListRef[] {
  return lists.filter((list) => !list.isPublic);
}

export type WebsiteFormMailingContactGuardResult = { ok: true } | { ok: false; error: string };

/**
 * Guard for WebsiteNewsletterForm._handle_website_form on mailing.contact.
 * Private mailing lists cannot be subscribed through the website form.
 */
export function guardMailingContactWebsiteForm(input: {
  modelName: string;
  rawListIds?: string | null;
  selectedLists: MailingListRef[];
}): WebsiteFormMailingContactGuardResult {
  if (input.modelName !== MAILING_CONTACT_MODEL) {
    return { ok: true };
  }
  const parsed = parseWebsiteFormListIds(input.rawListIds);
  if (!parsed.ok) {
    return parsed;
  }
  const privateLists = privateMailingLists(input.selectedLists);
  if (privateLists.length > 0) {
    return {
      ok: false,
      error: cannotSubscribeToPrivateListsError(privateLists.map((list) => list.name)),
    };
  }
  return { ok: true };
}

export type MailingContactInsertInput = {
  modelName: string;
  isPublicUser: boolean;
  listIdsCommand?: unknown;
  email?: string | null;
  emailNormalized?: string | null;
  partnerEmailNormalized?: string | null;
  partnerId?: number | null;
};

/**
 * Decide whether WebsiteNewsletterForm.insert_record should reuse an existing
 * contact for the authenticated portal/user submitting their own email.
 *
 * Odoo only takes this shortcut for mailing.contact submissions from logged-in
 * users where list_ids is a Command.SET (6, _, ids) and the normalized email
 * matches the current partner.
 */
export function shouldReuseAuthenticatedMailingContact(input: MailingContactInsertInput): boolean {
  if (input.modelName !== MAILING_CONTACT_MODEL) {
    return false;
  }
  if (input.isPublicUser) {
    return false;
  }
  if (!isCommandSet(input.listIdsCommand)) {
    return false;
  }
  if (!input.email) {
    return false;
  }
  const normalized = input.emailNormalized ?? null;
  const partnerNormalized = input.partnerEmailNormalized ?? null;
  return Boolean(normalized) && normalized === partnerNormalized;
}

export function isCommandSet(value: unknown): value is [6, unknown, number[]] {
  return Array.isArray(value) && value.length === 3 && value[0] === 6 && Array.isArray(value[2]);
}

export function commandSetIds(value: unknown): number[] {
  if (!isCommandSet(value)) {
    return [];
  }
  return value[2].filter((id): id is number => typeof id === 'number');
}

export type AuthenticatedMailingContactInsertPlan =
  | { kind: 'create_contact'; valuesPatch: { partner_id: number } }
  | { kind: 'reuse_contact'; contactId: number; linkPartnerId: number | null };

/**
 * Plan the authenticated self-subscribe shortcut after _update_subscription_from_email.
 * When no contact is returned, Odoo creates one and links the partner. When a
 * contact exists without partner, it links the partner then returns the contact.
 */
export function planAuthenticatedMailingContactInsert(input: {
  contactId?: number | null;
  contactPartnerId?: number | null;
  partnerId: number;
}): AuthenticatedMailingContactInsertPlan {
  if (!input.contactId) {
    return { kind: 'create_contact', valuesPatch: { partner_id: input.partnerId } };
  }
  return {
    kind: 'reuse_contact',
    contactId: input.contactId,
    linkPartnerId: input.contactPartnerId ? null : input.partnerId,
  };
}

export const WEBSITE_FORM_MAILING_CONTACT_WHITELIST = [
  'name',
  'first_name',
  'last_name',
  'email',
  'list_ids',
  'country_id',
  'tag_ids',
  'properties',
] as const;

export const MAILING_CONTACT_FORM_METADATA = {
  websiteFormKey: 'create_mailing_contact',
  websiteFormAccess: true,
  websiteFormLabel: 'Subscribe to Newsletter',
} as const;
