// Pure ports of mailing.mailing model / reply-to / sender decisions.
// Source: odoo-old/addons/mass_mailing/models/mailing.py
//   default_get                       :53-71
//   _compute_email_from               :286-301
//   _compute_warning_message          :404-414
//   _compute_medium_id                :417-420
//   _compute_source_id                :423-426
//   _compute_reply_to_mode            :429-440
//   _compute_reply_to                 :442-448
//   _compute_mailing_model_real       :450-452
//   _compute_mailing_model_id         :454-457
//   _compute_mailing_on_mailing_list  :459-463
//   _compute_use_exclusion_list       :475-482
//   _compute_mailing_type_description :521-524
//   _compute_ab_testing_is_winner_mailing :281-283
// Recordsets, mail servers, ir.model records and UTM refs stay with the
// caller; every function takes plain values.

import {
  selectionLabel,
  MAILING_TYPE_SELECTION,
  UTM_MEDIUM_EMAIL_XMLID,
  UTM_SOURCE_MAILING_XMLID,
} from './fields';

/** Models whose replies are email-based rather than chatter-based (mailing.py:429-440). */
export const EMAIL_REPLY_TO_MODELS: readonly string[] = [
  'res.partner',
  'mailing.list',
  'mailing.contact',
];

/** Models that always keep the exclusion list (mailing.py:475-482). */
export const EXCLUSION_LIST_MODELS: readonly string[] = ['mailing.list', 'mailing.contact'];

/** The model whose records a 'mailing.list' mailing really targets (mailing.py:450-452). */
export function computeMailingModelReal(modelName: string): string {
  return modelName === 'mailing.list' ? 'mailing.contact' : modelName;
}

/** `_compute_reply_to_mode` (mailing.py:429-440). */
export function computeReplyToMode(modelName: string): 'new' | 'update' {
  return EMAIL_REPLY_TO_MODELS.includes(modelName) ? 'new' : 'update';
}

/** `_compute_reply_to` (mailing.py:442-448): returns the new value. */
export function computeReplyTo(input: {
  mode: 'new' | 'update';
  replyTo: string | false | null;
  userEmail: string;
}): string | false {
  if (input.mode === 'new' && !input.replyTo) {
    return input.userEmail;
  }
  if (input.mode === 'update') {
    return false;
  }
  return input.replyTo || false;
}

/** `_compute_mailing_on_mailing_list` (mailing.py:459-463). */
export function computeMailingOnMailingList(modelName: string): boolean {
  return modelName === 'mailing.list';
}

/** `_compute_use_exclusion_list` (mailing.py:475-482): only resets those models. */
export function computeUseExclusionList(modelName: string, current: boolean): boolean {
  return EXCLUSION_LIST_MODELS.includes(modelName) ? true : current;
}

/** `_compute_mailing_type_description` (mailing.py:521-524). */
export function computeMailingTypeDescription(mailingType: string | false): string | false {
  return selectionLabel(MAILING_TYPE_SELECTION, mailingType);
}

/** `_compute_medium_id` (mailing.py:417-420): the xml id to resolve, or null to keep the value. */
export function computeMediumIdXmlId(
  mailingType: string,
  mediumId: number | false | null,
): string | null {
  return mailingType === 'mail' && !mediumId ? UTM_MEDIUM_EMAIL_XMLID : null;
}

/** `_compute_source_id` (mailing.py:423-426): the xml id to resolve, or null to keep the value. */
export function computeSourceIdXmlId(
  mailingType: string,
  sourceId: number | false | null,
): string | null {
  return mailingType === 'mail' && !sourceId ? UTM_SOURCE_MAILING_XMLID : null;
}

/** `_compute_ab_testing_is_winner_mailing` (mailing.py:281-283). */
export function computeAbTestingIsWinnerMailing(
  winnerMailingId: number | false | null,
  mailingId: number,
): boolean {
  return winnerMailingId === mailingId;
}

export interface EmailFromInput {
  /** The record's current email_from. */
  readonly emailFrom: string | false | null;
  /** create_uid.email_formatted or env.user.email_formatted. */
  readonly userEmail: string;
  /** ir.mail_server._get_default_from_address(). */
  readonly notificationEmail: string;
  /** from_filter of the selected mail server, or null when no server. */
  readonly serverFromFilter: string | null;
  /** ir.mail_server._match_from_filter(email, from_filter). */
  readonly matchesFromFilter: (email: string, fromFilter: string) => boolean;
}

/**
 * `_compute_email_from` (mailing.py:286-301): without a server keep or
 * fall back to the user email; with one prefer the current value, then the
 * user, then the notification address when the server filter accepts them.
 */
export function computeEmailFrom(input: EmailFromInput): string {
  const current = input.emailFrom || '';
  if (input.serverFromFilter === null) {
    return current || input.userEmail;
  }
  if (current && input.matchesFromFilter(current, input.serverFromFilter)) {
    return current;
  }
  if (input.matchesFromFilter(input.userEmail, input.serverFromFilter)) {
    return input.userEmail;
  }
  if (input.matchesFromFilter(input.notificationEmail, input.serverFromFilter)) {
    return input.notificationEmail;
  }
  return current || input.userEmail;
}

/** The warning text of `_compute_warning_message` (mailing.py:404-414). */
export const EMAIL_FROM_WARNING =
  'This email from can not be used with this mail server.\n' +
  'Your emails might be marked as spam on the mail clients.';

/** `_compute_warning_message` (mailing.py:404-414). */
export function computeWarningMessage(input: {
  mailingType: string;
  emailFrom: string | false | null;
  serverFromFilter: string | null;
  matchesFromFilter: (email: string, fromFilter: string) => boolean;
}): string | false {
  if (input.mailingType !== 'mail') {
    return false;
  }
  if (
    input.serverFromFilter !== null &&
    !input.matchesFromFilter(input.emailFrom || '', input.serverFromFilter)
  ) {
    return EMAIL_FROM_WARNING;
  }
  return false;
}

/** `_check_is_template_mailing_type` (mailing.py:244-248): templates are email only. */
export function isTemplateMailingTypeValid(isTemplate: boolean, mailingType: string): boolean {
  return !isTemplate || mailingType === 'mail';
}

/** The `_email_from` CHECK as a predicate (mailing.py:239-242). */
export function isEmailFromConstraintSatisfied(input: {
  isTemplate: boolean;
  emailFrom: string | false | null;
  mailingType: string;
}): boolean {
  return input.isTemplate || Boolean(input.emailFrom) || input.mailingType !== 'mail';
}

/** res.config.settings onchange (res_config_settings.py:40-43): clearing the flag clears the server. */
export function computeMailServerOnchange(input: {
  outgoingMailServer: boolean;
  mailServerId: number | false | null;
}): number | false {
  return input.outgoingMailServer ? input.mailServerId || false : false;
}

/**
 * `ir.model.is_mailing_enabled` compute (ir_model.py:18-21): the model must not
 * be transient and must set `_mailing_enabled`.
 */
export function isMailingEnabledModel(input: {
  isTransient: boolean;
  mailingEnabled: boolean;
}): boolean {
  return !input.isTransient && input.mailingEnabled;
}

/**
 * `ir.model._search_is_mailing_enabled` (ir_model.py:23-37): the valid models
 * are those in the registry, non-transient and mailing enabled. The caller
 * turns them into `('id', operator, ids)`.
 */
export function filterMailingEnabledModels(
  models: readonly {
    model: string;
    inRegistry: boolean;
    isTransient: boolean;
    mailingEnabled: boolean;
  }[],
): string[] {
  return models
    .filter(
      (model) =>
        model.inRegistry &&
        isMailingEnabledModel({
          isTransient: model.isTransient,
          mailingEnabled: model.mailingEnabled,
        }),
    )
    .map((model) => model.model);
}

/**
 * `default_get` calendar part (mailing.py:57-64): a calendar date in the
 * future switches the defaults to a scheduled mailing when both fields are
 * requested.
 */
export function computeCalendarDateDefaults(input: {
  defaultCalendarDate: Date | null;
  requestedFields: readonly string[];
  now: Date;
}): { scheduleType: 'scheduled'; scheduleDate: Date } | null {
  if (
    input.defaultCalendarDate &&
    input.requestedFields.includes('schedule_type') &&
    input.requestedFields.includes('schedule_date') &&
    input.defaultCalendarDate.getTime() > input.now.getTime()
  ) {
    return { scheduleType: 'scheduled', scheduleDate: input.defaultCalendarDate };
  }
  return null;
}

/**
 * `default_get` contact-list part (mailing.py:66-71): when the target is
 * mailing.list and exactly one list exists, preselect it.
 */
export function computeDefaultContactListIds(input: {
  requestedFields: readonly string[];
  currentContactListIds: readonly number[];
  mailingModelName: string | false;
  existingListIds: readonly number[];
}): number[] | null {
  if (
    input.requestedFields.includes('contact_list_ids') &&
    input.currentContactListIds.length === 0 &&
    input.mailingModelName === 'mailing.list' &&
    input.existingListIds.length === 1
  ) {
    return [input.existingListIds[0]];
  }
  return null;
}
