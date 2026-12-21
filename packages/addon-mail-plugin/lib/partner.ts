// Pure ports of the mail plugin partner endpoints.
// Source: odoo-old/addons/mail_plugin/controllers/mail_plugin.py (pinned
// 67611077d3ee): res_partner_get :22-46, res_partner_create :49-56,
// _search_or_create_partner :58-72, _get_partner_values :190-213 and
// _get_contact_data :215-223.
// ORM browse/search/create, access checks, email normalization, alias
// lookup, partner matching and image data URIs are caller-supplied.

export const MISSING_PARTNER_OR_EMAIL_ERROR =
  'You need to specify at least the partner_id or the email';
export const BAD_EMAIL_ERROR = 'Bad Email.';
export const NOTIFICATION_ADDRESS_ERROR =
  'This is your notification address. Search the Contact manually to link this email to a record.';

/** The res.partner values the plugin payload reads (mail_plugin.py:194-200). */
export interface PartnerRecord {
  readonly id: number;
  readonly name?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly isCompany?: boolean | null;
  readonly parentName?: string | null;
  /** `image_data_uri(avatar_128)`; null or absent when avatar_128 is empty. */
  readonly avatarDataUri?: string | null;
  /** `partner.check_access('write')` succeeded. */
  readonly canWrite?: boolean | null;
}

/** The JSON payload returned by `_get_partner_values` (:194-213). */
export interface PartnerPayload {
  readonly id: number;
  readonly name: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly is_company: boolean;
  readonly parent_name: string | null;
  readonly image?: string;
  readonly can_write_on_partner: boolean;
}

export interface ParsedContact {
  readonly name: string;
  readonly emailNormalized: string;
}

export interface PartnerPayloadOptions {
  /** `tools.parse_contact_from_email` (odoo/tools/mail.py:1118-1148). */
  readonly parseContactFromEmail: (email: string | null) => ParsedContact;
}

/** `_get_partner_values(partner)` (:190-213). */
export function computePartnerPayload(
  partner: PartnerRecord | null | undefined,
  options: PartnerPayloadOptions,
): PartnerPayload | Record<string, never> {
  if (!partner) {
    return {};
  }
  const email = partner.email ?? null;
  let name = partner.name ?? '';
  if (!name) {
    // Always ensure that the partner has a name (:208-211).
    const parsed = options.parseContactFromEmail(email);
    name = parsed.name || parsed.emailNormalized;
  }
  const payload: PartnerPayload = {
    id: partner.id,
    name,
    email,
    phone: partner.phone ?? null,
    is_company: Boolean(partner.isCompany),
    parent_name: partner.parentName ?? null,
    ...(partner.avatarDataUri ? { image: partner.avatarDataUri } : {}),
    can_write_on_partner: Boolean(partner.canWrite),
  };
  return payload;
}

/** `_get_contact_data(partner, email)` (:215-223). */
export interface PartnerContactData {
  readonly partner: PartnerPayload | Record<string, never>;
  readonly can_create_partner: boolean;
}

export interface PartnerGetError {
  readonly error: string;
  readonly partner?: Record<string, never>;
}

export type PartnerGetResult = PartnerGetError | PartnerContactData;

export interface PartnerGetInput {
  readonly partnerId?: number | null;
  readonly email?: string | null;
  /** `tools.email_normalize`; null or '' when the email is invalid. */
  readonly normalizeEmail: (email: string) => string | null;
  readonly findPartnerById: (id: number) => PartnerRecord | null;
  /** `mail.alias.domain._find_aliases`; returns the matching emails. */
  readonly findAliases: (emails: readonly string[]) => readonly string[];
  /** `mail.thread._partner_find_from_emails_single([email], no_create=True)`. */
  readonly findPartnerByEmail: (email: string) => PartnerRecord | null;
  readonly canCreatePartner: boolean;
  readonly payloadOptions: PartnerPayloadOptions;
}

function contactData(
  partner: PartnerRecord | null,
  canCreatePartner: boolean,
  options: PartnerPayloadOptions,
): PartnerContactData {
  return {
    partner: computePartnerPayload(partner, options),
    can_create_partner: canCreatePartner,
  };
}

/**
 * `res_partner_get(email=None, partner_id=None)` (:22-46). Odoo truthiness
 * is kept: a partner id 0 or an empty email counts as absent. The partner-id
 * path uses `browse(partner_id).exists()`, so a missing partner yields the
 * empty payload.
 */
export function planPartnerGet(input: PartnerGetInput): PartnerGetResult {
  const partnerId = input.partnerId ?? null;
  const email = input.email ?? null;
  if (!partnerId && !email) {
    return { error: MISSING_PARTNER_OR_EMAIL_ERROR };
  }
  if (partnerId) {
    return contactData(
      input.findPartnerById(partnerId),
      input.canCreatePartner,
      input.payloadOptions,
    );
  }
  const emailText = email as string;
  const normalizedEmail = input.normalizeEmail(emailText);
  if (!normalizedEmail) {
    return { error: BAD_EMAIL_ERROR, partner: {} };
  }
  if (input.findAliases([normalizedEmail]).length > 0) {
    return { partner: {}, error: NOTIFICATION_ADDRESS_ERROR };
  }
  return contactData(
    input.findPartnerByEmail(emailText),
    input.canCreatePartner,
    input.payloadOptions,
  );
}

export interface PartnerCreateInput {
  readonly email: string;
  readonly name: string;
  readonly normalizeEmail: (email: string) => string | null;
  /** `mail.thread._mail_find_partner_from_emails([email])`. */
  readonly findPartnersByEmail: (email: string) => readonly (PartnerRecord | null)[] | null;
  readonly findAliases: (emails: readonly string[]) => readonly string[];
}

export type PartnerCreatePlan =
  | {
      readonly kind: 'bad-request';
      readonly reason: 'invalid-email' | 'notification-address';
    }
  | { readonly kind: 'existing'; readonly partner: PartnerRecord }
  | {
      readonly kind: 'create';
      readonly values: { readonly name: string; readonly email: string };
    };

/**
 * `_search_or_create_partner(email, name)` (:58-72): an invalid email or a
 * notification address raises BadRequest, an existing match wins, otherwise
 * the create values keep the raw email. The create itself is the caller's.
 */
export function planPartnerCreate(input: PartnerCreateInput): PartnerCreatePlan {
  const normalizedEmail = input.normalizeEmail(input.email);
  if (!normalizedEmail) {
    return { kind: 'bad-request', reason: 'invalid-email' };
  }
  let partner: PartnerRecord | null = null;
  for (const candidate of input.findPartnersByEmail(input.email) ?? []) {
    if (candidate) {
      partner = candidate;
      break;
    }
  }
  if (partner) {
    return { kind: 'existing', partner };
  }
  if (input.findAliases([normalizedEmail]).length > 0) {
    return { kind: 'bad-request', reason: 'notification-address' };
  }
  return { kind: 'create', values: { name: input.name, email: input.email } };
}
