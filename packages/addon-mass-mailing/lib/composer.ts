// Pure ports of the mass_mailing mail.compose.message overrides.
// Source: odoo-old/addons/mass_mailing/wizard/mail_compose_message.py
//   _action_send_mail                 :20-27
//   _invalid_email_state             :29-33
//   _generate_mail_notification_values :35-39
//   _prepare_mail_values             :41-75
//   _prepare_mail_values_mailing_traces :96-121
//   _prepare_mailing_values          :123-136
//   _manage_mail_values              :138-155
//   _is_mass_mailing                 :157-159
// and odoo-old/addons/mass_mailing/wizard/mailing_mailing_test.py
//   send_mail_test recipients :124-131 and subject :135.
// The composer, QWeb rendering, mail.mail create/send and unlink stay with
// the caller.

import { splitAddressPairs } from './import';

/** `_is_mass_mailing` (mail_compose_message.py:157-159). */
export function isMassMailing(input: {
  compositionMode: string;
  massMailingId: number | false | null;
  modelIsThread: boolean;
}): boolean {
  return (
    input.compositionMode === 'mass_mail' && Boolean(input.massMailingId) && input.modelIsThread
  );
}

/** `_invalid_email_state` (mail_compose_message.py:29-33): invalid emails are cancelled. */
export function computeInvalidEmailState(massMailing: boolean, defaultState: string): string {
  return massMailing ? 'cancel' : defaultState;
}

/** `_generate_mail_notification_values` (mail_compose_message.py:35-39): no notifications. */
export function shouldGenerateMailNotifications(massMailing: boolean): boolean {
  return !massMailing;
}

export interface MailingValuesInput {
  readonly attachmentIds: readonly number[];
  readonly body: string | false | null;
  readonly campaignId: number | false | null;
  readonly model: string;
  readonly mailingModelId: number;
  readonly resDomain: string | false | null;
  readonly resIds: readonly number[];
  readonly replyTo: string | false | null;
  readonly replyToMode: string;
  readonly subject: string;
  readonly useExclusionList: boolean;
  readonly now: Date;
}

export interface MailingValues {
  readonly attachment_ids: [number, number, number[]];
  readonly body_html: string | false | null;
  readonly campaign_id: number | false;
  readonly mailing_model_id: number;
  readonly mailing_domain: string;
  readonly reply_to: string | false;
  readonly reply_to_mode: string;
  readonly sent_date: Date;
  readonly state: 'done';
  readonly subject: string;
  readonly use_exclusion_list: boolean;
}

/** `_prepare_mailing_values` (mail_compose_message.py:123-136). */
export function prepareMailingValues(input: MailingValuesInput): MailingValues {
  return {
    attachment_ids: [6, 0, [...input.attachmentIds]],
    body_html: input.body,
    campaign_id: input.campaignId || false,
    mailing_model_id: input.mailingModelId,
    mailing_domain: input.resDomain || `[('id', 'in', [${input.resIds.join(', ')}])]`,
    reply_to: input.replyToMode === 'new' ? input.replyTo || false : false,
    reply_to_mode: input.replyToMode,
    sent_date: input.now,
    state: 'done',
    subject: input.subject,
    use_exclusion_list: input.useExclusionList,
  };
}

export interface MailValuesLike {
  readonly messageId: string;
  readonly state?: string;
  readonly failureType?: string | false;
}

export interface TraceValues {
  readonly email: string;
  readonly mass_mailing_id: number;
  readonly message_id: string;
  readonly model: string;
  readonly res_id: number;
  readonly trace_status?: 'cancel' | 'error';
  readonly failure_type?: string;
}

/**
 * `_prepare_mail_values_mailing_traces` per recipient (mail_compose_message.py:96-121):
 * the first normalized email (or the raw one), the mail data, and the
 * still-born state propagated from the mail values.
 */
export function prepareTraceValues(input: {
  resId: number;
  mailValues: MailValuesLike;
  mailToNormalized: readonly string[];
  mailTo: readonly string[];
  massMailingId: number;
  model: string;
}): TraceValues {
  const emails = input.mailToNormalized.length > 0 ? input.mailToNormalized : input.mailTo;
  const values: {
    email: string;
    mass_mailing_id: number;
    message_id: string;
    model: string;
    res_id: number;
    trace_status?: 'cancel' | 'error';
    failure_type?: string;
  } = {
    email: emails[0] ?? '',
    mass_mailing_id: input.massMailingId,
    message_id: input.mailValues.messageId,
    model: input.model,
    res_id: input.resId,
  };
  if (input.mailValues.state === 'cancel') {
    values.trace_status = 'cancel';
  } else if (input.mailValues.state === 'exception') {
    values.trace_status = 'error';
  }
  if (input.mailValues.failureType) {
    values.failure_type = input.mailValues.failureType;
  }
  return values;
}

/**
 * `_manage_mail_values` (mail_compose_message.py:138-155): cancelled mails
 * create a trace and disappear from the result; kept mail values are returned.
 */
export function partitionCanceledMailValues<
  T extends { state?: string; mailingTraceIds?: readonly unknown[] },
>(
  entries: ReadonlyMap<number, T>,
): {
  tracesToCreate: TraceValues[];
  remaining: Map<number, T>;
} {
  const tracesToCreate: TraceValues[] = [];
  const remaining = new Map<number, T>();
  for (const [resId, mailValues] of entries) {
    const traceCommands = mailValues.mailingTraceIds;
    if (
      mailValues.state === 'cancel' &&
      traceCommands &&
      traceCommands.length === 1 &&
      Array.isArray(traceCommands[0]) &&
      traceCommands[0].length === 3 &&
      traceCommands[0][0] === 0
    ) {
      tracesToCreate.push(traceCommands[0][2] as TraceValues);
      continue;
    }
    remaining.set(resId, mailValues);
  }
  return { tracesToCreate, remaining };
}

/** Test mailing subject (mailing_mailing_test.py:135). */
export function testMailingSubject(subject: string): string {
  return `[TEST] ${subject}`;
}

/** Odoo single-email regex (odoo/tools/mail.py:817). */
export const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}/;

/**
 * The recipient split of `send_mail_test` (mailing_mailing_test.py:124-131):
 * every address of every line is split by tools.email_split; addresses with a
 * valid email are kept, the others become invalid candidates (email or name).
 */
export function parseTestRecipients(lines: readonly string[]): {
  validEmails: string[];
  invalidCandidates: string[];
} {
  const validEmails: string[] = [];
  const invalidCandidates: string[] = [];
  for (const line of lines) {
    for (const { name, email } of splitAddressPairs(line)) {
      const found = email.match(EMAIL_RE);
      if (found) {
        validEmails.push(found[0]);
      } else {
        invalidCandidates.push(email || name);
      }
    }
  }
  return { validEmails, invalidCandidates };
}

/** The notification line for invalid test addresses (mailing_mailing_test.py:157-158). */
export function incorrectAddressesMessage(candidates: readonly string[]): string {
  return `Mailing addresses incorrect: ${candidates.join(', ')}`;
}
