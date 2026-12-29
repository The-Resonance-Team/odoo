// Pure port of the website_crm_sms website.visitor extension.
// Source: odoo-old/addons/website_crm_sms/models/website_visitor.py (pinned
// 67611077d3ee)
//   _check_for_sms_composer       :10-16
//   _prepare_sms_composer_context :18-28
// The super() implementations live in website_sms (partner phone check and
// the res.partner composer defaults) and stay with the caller: their results
// are inputs here.

import { selectSmsComposerLead, type SmsComposerLead } from './lead-confidence';

/**
 * A composer context as Odoo passes it around. Keys keep Odoo's snake_case
 * names; the known ones are typed and any other key is passed through.
 */
export interface SmsComposerContext {
  readonly default_res_model?: string;
  readonly default_res_id?: number | false;
  readonly default_composition_mode?: string;
  readonly default_number_field_name?: string;
  readonly number_field_name?: string;
  readonly [key: string]: unknown;
}

/** The context the addon builds for a lead (:23-27). */
export interface LeadSmsComposerContext extends SmsComposerContext {
  readonly default_res_model: 'crm.lead';
  readonly default_res_id: number;
  readonly number_field_name: 'phone';
}

/** Values `_check_for_sms_composer` reads (:10-16). */
export interface SmsComposerCheckInput {
  /** Result of the next `_check_for_sms_composer`; website_sms returns `bool(partner.phone)`. */
  readonly superCheck: boolean;
  /** `website.visitor.mobile`. */
  readonly mobile: string | false;
  /** `website.visitor.lead_ids`. */
  readonly leads: readonly SmsComposerLead[];
}

/** Values `_prepare_sms_composer_context` reads (:18-28). */
export interface SmsComposerPrepareInput {
  /** `website.visitor.partner_id.id`; false when empty. */
  readonly partnerId: number | false;
  /** `website.visitor.mobile`. */
  readonly mobile: string | false;
  /** `website.visitor.lead_ids`. */
  readonly leads: readonly SmsComposerLead[];
  /** Result of the next `_prepare_sms_composer_context`; website_sms returns the res.partner defaults. */
  readonly fallbackContext: SmsComposerContext;
}

/**
 * `_check_for_sms_composer` (:10-16): the super check, or else true when a
 * lead has the visitor's mobile number. The selection is only tested for
 * emptiness, so an inactive matching lead also opens the composer.
 */
export function checkForSmsComposer(input: SmsComposerCheckInput): boolean {
  const { superCheck, mobile, leads } = input;
  if (!superCheck && leads.length > 0 && selectSmsComposerLead(leads, mobile)) {
    return true;
  }
  return superCheck;
}

/**
 * `_prepare_sms_composer_context` (:18-28): without a partner, the most
 * confident lead whose phone is the visitor's mobile becomes the composer
 * target (crm.lead, its id, phone field). Otherwise the super context is
 * returned unchanged.
 */
export function prepareSmsComposerContext(input: SmsComposerPrepareInput): SmsComposerContext {
  const { partnerId, mobile, leads, fallbackContext } = input;
  if (!partnerId && leads.length > 0) {
    const lead = selectSmsComposerLead(leads, mobile);
    if (lead) {
      const context: LeadSmsComposerContext = {
        default_res_model: 'crm.lead',
        default_res_id: lead.id,
        number_field_name: 'phone',
      };
      return context;
    }
  }
  return fallbackContext;
}
