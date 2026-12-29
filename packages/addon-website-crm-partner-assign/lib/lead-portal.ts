// Pure ports of the crm.lead portal access and messages.
// Source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
//   _assert_portal_write_access :37-42
//   _get_partner_email_update  :44-48
//   _get_partner_phone_update  :50-54
//   write                      :56-62
//   partner_interested         :219-226
//   partner_desinterested      :228-250
// Writes, chatter, sudo and ORM searches stay in the caller.

export const PORTAL_WRITE_ACCESS_ERROR =
  'Only users with commercial partner which is a parent of the assigned partner can edit this lead.';

export interface PortalWriteAccessInput {
  readonly isPortalUser: boolean;
  readonly isSuperuser: boolean;
  /** Every lead being written. */
  readonly leadIds: readonly bigint[];
  /** Leads whose `partner_assigned_id` is a child of the user's commercial partner. */
  readonly allowedLeadIds: readonly bigint[];
}

/**
 * `_assert_portal_write_access` (crm_lead.py:37-42): a portal user that is
 * not superuser may only write leads whose assigned partner belongs to their
 * commercial partner hierarchy. Returns Odoo's English AccessError message,
 * or null when allowed; the caller raises.
 */
export function checkPortalWriteAccess(input: PortalWriteAccessInput): string | null {
  if (!input.isPortalUser || input.isSuperuser) {
    return null;
  }
  const allowed = new Set(input.allowedLeadIds);
  if (input.leadIds.every((id) => allowed.has(id))) {
    return null;
  }
  return PORTAL_WRITE_ACCESS_ERROR;
}

export interface PartnerContactUpdateInput<T> {
  /** `'lead_no_partner_update' in env.context`. */
  readonly leadNoPartnerUpdate: boolean;
  /** `super()._get_partner_email_update(...)` or the phone twin. */
  readonly parentValue: T;
}

/**
 * `_get_partner_email_update` and `_get_partner_phone_update`
 * (crm_lead.py:44-54): the context flag forces False, otherwise the parent
 * decision is kept.
 */
export function decidePartnerContactUpdate<T>(input: PartnerContactUpdateInput<T>): T | false {
  if (input.leadNoPartnerUpdate) {
    return false;
  }
  return input.parentValue;
}

export interface WriteValueEntry {
  readonly fieldName: string;
  readonly fieldType: string | null;
  readonly comodelName: string | null;
  readonly value: bigint | null;
}

export interface ModelAccessCheck {
  readonly model: string;
  /** The browsed id; null for Odoo's False (the empty recordset still checks the model). */
  readonly id: bigint | null;
}

/**
 * `write` (crm_lead.py:56-62): before a portal user writes, every many2one
 * value is browsed and checked for read access. Returns the checks in value
 * order; the access check itself is the caller's.
 */
export function collectPortalWriteMany2oneChecks(input: {
  readonly isPortalUser: boolean;
  readonly isSuperuser: boolean;
  readonly values: readonly WriteValueEntry[];
}): ModelAccessCheck[] {
  if (!input.isPortalUser || input.isSuperuser) {
    return [];
  }
  const checks: ModelAccessCheck[] = [];
  for (const entry of input.values) {
    if (entry.fieldType === 'many2one' && entry.comodelName) {
      checks.push({ model: entry.comodelName, id: entry.value });
    }
  }
  return checks;
}

/** markupsafe escaping as used by the `Markup('<p>%s</p>') % value` format. */
function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

function paragraph(text: string): string {
  return `<p>${escapeHtml(text)}</p>`;
}

/** `partner_interested` message (crm_lead.py:221-223); English only. */
export function buildPartnerInterestedMessage(comment: string | null): string {
  let message = paragraph('I am interested by this lead.');
  if (comment) {
    message += paragraph(comment);
  }
  return message;
}

/** `(4, id, False)` tag command. */
export type TagCommand = readonly [4, bigint, false];
/** `(4, id, 0)` many2many command. */
export type PartnerCommand = readonly [4, bigint, 0];

export interface PartnerDeclineInput {
  readonly comment: string | null;
  readonly contacted: boolean;
  readonly spam: boolean;
  /** Partners found with `child_of` the user's commercial partner. */
  readonly declinedPartnerIds: readonly bigint[];
  /** `tag_portal_lead_is_spam` id, null when the record does not exist. */
  readonly spamTagId: bigint | null;
  readonly currentTagIds: readonly bigint[];
}

export interface PartnerDeclineValues {
  readonly partnerAssignedId: false;
  readonly tagIds?: readonly TagCommand[];
  readonly partnerDeclinedIds?: readonly PartnerCommand[];
}

export interface PartnerDeclineResult {
  readonly message: string;
  readonly values: PartnerDeclineValues;
}

/**
 * `partner_desinterested` (crm_lead.py:228-250): the posted message and the
 * values written after unsubscribing the commercial partner tree. The spam
 * tag is added only when it exists and is missing; declined partners are
 * appended one command each.
 */
export function computePartnerDecline(input: PartnerDeclineInput): PartnerDeclineResult {
  const base = input.contacted
    ? 'I am not interested by this lead. I contacted the lead.'
    : 'I am not interested by this lead. I have not contacted the lead.';
  let message = paragraph(base);
  if (input.comment) {
    message += paragraph(input.comment);
  }
  const tagIds: TagCommand[] = [];
  const partnerDeclinedIds: PartnerCommand[] = [];
  if (input.spam && input.spamTagId !== null && !input.currentTagIds.includes(input.spamTagId)) {
    tagIds.push([4, input.spamTagId, false]);
  }
  for (const partnerId of input.declinedPartnerIds) {
    partnerDeclinedIds.push([4, partnerId, 0]);
  }
  const values: {
    partnerAssignedId: false;
    tagIds?: TagCommand[];
    partnerDeclinedIds?: PartnerCommand[];
  } = { partnerAssignedId: false };
  if (tagIds.length > 0) {
    values.tagIds = tagIds;
  }
  if (partnerDeclinedIds.length > 0) {
    values.partnerDeclinedIds = partnerDeclinedIds;
  }
  return { message, values };
}
