// Pure ports of the survey.invite wizard recipient handling.
// Source: odoo-old/addons/survey/wizard/survey_invite.py (pinned
// 67611077d3ee)
//   _check_deadline_after_schedule :68-74
//   _compute_send_email          :76-79
//   _compute_existing_partner_ids :84-87
//   _compute_existing_emails     :89-94
//   _compute_existing_text       :96-112
//   _onchange_emails             :124-140
//   _onchange_partner_ids        :142-154
//   action_invite                :269-291
// The searches, creates and writes stay in the caller.

import { emailSplitAndFormat, splitEmailList } from './email';

/** _compute_send_email (:76-79): the email composer only opens for token surveys. */
export function computeSendEmail(surveyAccessMode: string): boolean {
  return surveyAccessMode === 'token';
}

/**
 * _compute_existing_partner_ids (:84-87): partners already invited.
 * Odoo returns list(set & set) in an unspecified order; this keeps the
 * partner_ids order, which is an intentional difference.
 */
export function computeExistingPartnerIds(
  userInputPartnerIds: readonly number[],
  partnerIds: readonly number[],
): number[] {
  const existing = new Set(userInputPartnerIds);
  const seen = new Set<number>();
  const result: number[] = [];
  for (const id of partnerIds) {
    if (existing.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

/**
 * _compute_existing_emails (:89-94): the emails of the text that were already
 * invited, newline-joined. Odoo iterates a set; this keeps first occurrence
 * order (intentional difference).
 */
export function computeExistingEmails(
  emailsText: string | null,
  userInputEmails: readonly (string | null)[],
): string {
  const existing = new Set(userInputEmails);
  const seen = new Set<string>();
  const emails: string[] = [];
  for (const email of splitEmailList(emailsText ?? '')) {
    if (seen.has(email)) {
      continue;
    }
    seen.add(email);
    if (existing.has(email)) {
      emails.push(email);
    }
  }
  return emails.join('\n');
}

export interface ExistingTextInput {
  /** Names of existing_partner_ids, in id order. */
  readonly partnerNames: readonly string[];
  /** The existing_emails text, newline-joined. */
  readonly existingEmails: string;
}

/**
 * _compute_existing_text (:96-112): the warning about already invited
 * customers and emails, null when nobody was.
 */
export function computeExistingText(input: ExistingTextInput): string | null {
  let existingText: string | null = null;
  if (input.partnerNames.length > 0) {
    existingText = `The following customers have already received an invite: ${input.partnerNames.join(', ')}.`;
  }
  if (input.existingEmails) {
    existingText = existingText ? `${existingText}\n` : '';
    existingText += `The following emails have already received an invite: ${input.existingEmails}.`;
  }
  return existingText;
}

export interface DeadlineAfterScheduleInput {
  readonly scheduledDate: Date | null;
  readonly deadline: Date | null;
}

/** _check_deadline_after_schedule (:68-74): the validation message, null when valid. */
export function checkDeadlineAfterSchedule(input: DeadlineAfterScheduleInput): string | null {
  if (
    input.scheduledDate &&
    input.deadline &&
    input.scheduledDate.getTime() > input.deadline.getTime()
  ) {
    return 'The answer deadline should be after the email schedule date.';
  }
  return null;
}

export interface EmailsOnchangeInput {
  readonly emailsText: string | null;
  /** survey.users_login_required. */
  readonly surveyUsersLoginRequired: boolean;
  /** survey.users_can_signup. */
  readonly surveyUsersCanSignup: boolean;
}

export interface EmailsOnchangePlan {
  /** The emails field value after the onchange, null on error. */
  readonly emails: string | null;
  readonly error: string | null;
}

/**
 * _onchange_emails (:124-140): a survey requiring login refuses external
 * emails unless signup is allowed; otherwise the text is validated and the
 * formatted addresses are newline-joined.
 */
export function planEmailsOnchange(input: EmailsOnchangeInput): EmailsOnchangePlan {
  if (input.emailsText && input.surveyUsersLoginRequired && !input.surveyUsersCanSignup) {
    return {
      emails: null,
      error:
        'This survey does not allow external people to participate. You should create user accounts or update survey access mode accordingly.',
    };
  }
  if (!input.emailsText) {
    return { emails: input.emailsText, error: null };
  }
  const valid: string[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const email of splitEmailList(input.emailsText)) {
    if (seen.has(email)) {
      continue;
    }
    seen.add(email);
    const formatted = emailSplitAndFormat(email);
    if (formatted.length === 0) {
      errors.push(email);
    } else {
      valid.push(...formatted);
    }
  }
  if (errors.length > 0) {
    return {
      emails: null,
      error: `Some emails you just entered are incorrect: ${errors.join(', ')}`,
    };
  }
  return { emails: valid.join('\n'), error: null };
}

export interface PartnerOnchangeInput {
  readonly surveyUsersLoginRequired: boolean;
  readonly surveyUsersCanSignup: boolean;
  readonly partnerIds: readonly number[];
  /** The searched partners without a user, in search order. */
  readonly partnersWithoutUser: readonly { readonly id: number; readonly name: string }[];
}

/** _onchange_partner_ids (:142-154): the missing user account message, or null. */
export function checkPartnerIdsOnchange(input: PartnerOnchangeInput): string | null {
  if (!input.surveyUsersLoginRequired || input.partnerIds.length === 0) {
    return null;
  }
  if (input.surveyUsersCanSignup) {
    return null;
  }
  const selected = new Set(input.partnerIds);
  const invalid = input.partnersWithoutUser.filter((partner) => selected.has(partner.id));
  if (invalid.length === 0) {
    return null;
  }
  return `The following recipients have no user account: ${invalid.map((partner) => partner.name).join(', ')}. You should create user accounts for them or allow external signup in configuration.`;
}

export interface InviteEmailCandidate {
  readonly raw: string;
  /** email_normalize(raw), null when none. */
  readonly normalized: string | null;
  /** The partner found for the normalized email, or null. */
  readonly partnerId: number | null;
  /** email_split_and_format(raw). */
  readonly formatted: readonly string[];
}

export interface InviteRecipientsInput {
  readonly partnerIds: readonly number[];
  readonly candidates: readonly InviteEmailCandidate[];
}

export interface InviteRecipientsPlan {
  readonly partnerIds: number[];
  readonly emails: string[];
  readonly error: string | null;
}

/**
 * action_invite (:275-289): emails resolved to partners join the selected
 * ones, the others are kept formatted; no recipient is an error.
 */
export function planInviteRecipients(input: InviteRecipientsInput): InviteRecipientsPlan {
  const partnerIds: number[] = [...input.partnerIds];
  const emails: string[] = [];
  for (const candidate of input.candidates) {
    if (candidate.partnerId !== null) {
      if (!partnerIds.includes(candidate.partnerId)) {
        partnerIds.push(candidate.partnerId);
      }
    } else {
      emails.push(...candidate.formatted);
    }
  }
  if (partnerIds.length === 0 && emails.length === 0) {
    return { partnerIds: [], emails: [], error: 'Please enter at least one valid recipient.' };
  }
  return { partnerIds, emails, error: null };
}
