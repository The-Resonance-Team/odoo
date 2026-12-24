// Pure port of crm_mail_plugin's lead creation values.
// Source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   crm_lead_create :88-118
// The route, the ORM browse/create/with_company, html2plaintext,
// image_data_uri and the ir.attachment storage stay in the caller.

import type { LeadFormatValues } from './lead-format';
import { CRM_LEAD_MODEL } from './models';

export interface LeadCreatePartnerInput {
  /** The partner_id request argument. */
  readonly partnerId: bigint | null;
  /** `res.partner.browse(partner_id).exists()` is non-empty. */
  readonly partnerExists: boolean;
}

export type LeadCreatePartnerPlan =
  | { readonly kind: 'partner-not-found'; readonly error: 'partner_not_found' }
  | { readonly kind: 'existing-partner'; readonly partnerId: bigint }
  | { readonly kind: 'search-or-create' };

/**
 * The partner branch of `crm_lead_create` (:93-99): an explicit partner must
 * exist (the lead then follows its company), otherwise the partner is searched
 * by email and created when missing.
 */
export function planLeadCreatePartner(input: LeadCreatePartnerInput): LeadCreatePartnerPlan {
  if (input.partnerId !== null) {
    if (!input.partnerExists) {
      return { kind: 'partner-not-found', error: 'partner_not_found' };
    }
    return { kind: 'existing-partner', partnerId: input.partnerId };
  }
  return { kind: 'search-or-create' };
}

export interface LeadCreateValuesInput {
  /** `html2plaintext(email_subject)`; the conversion is the caller's. */
  readonly emailSubjectPlaintext: string;
  readonly partnerId: bigint;
  readonly emailBody: string;
}

export interface LeadCreateValues {
  readonly name: string;
  readonly partner_id: bigint;
  readonly description: string;
}

/** The `crm.lead.create` values (:101-105). */
export function computeLeadCreateValues(input: LeadCreateValuesInput): LeadCreateValues {
  return {
    name: input.emailSubjectPlaintext,
    partner_id: input.partnerId,
    description: input.emailBody,
  };
}

/** One `(filename, base64 content)` attachment tuple as received (:113). */
export type LeadAttachmentInput = readonly [name: string | null, content: string];

export interface LeadAttachmentValues {
  readonly name: string;
  readonly raw: string;
  readonly res_model: string;
  readonly res_id: bigint;
}

/**
 * The `ir.attachment` values of a lead creation (:107-113): an empty filename
 * becomes 'attachment', and every attachment is linked to the new lead.
 */
export function computeLeadAttachmentValues(
  attachments: readonly LeadAttachmentInput[] | null | undefined,
  leadId: bigint,
): LeadAttachmentValues[] {
  return (attachments ?? []).map(([name, content]) => ({
    name: name || 'attachment',
    raw: content,
    res_model: CRM_LEAD_MODEL,
    res_id: leadId,
  }));
}

export interface LeadCreateResponseInput {
  readonly formattedLead: LeadFormatValues;
  /** `lead.partner_id.id`. */
  readonly partnerId: bigint;
  /** `image_data_uri(partner.avatar_128)`; the conversion is the caller's. */
  readonly partnerImage: string;
}

export interface LeadCreateResponseValues extends LeadFormatValues {
  readonly partner_id: bigint;
  readonly partner_image: string;
}

/** The response values (:115-118): the formatted lead plus partner id and image. */
export function computeLeadCreateResponse(
  input: LeadCreateResponseInput,
): LeadCreateResponseValues {
  return {
    ...input.formattedLead,
    partner_id: input.partnerId,
    partner_image: input.partnerImage,
  };
}
