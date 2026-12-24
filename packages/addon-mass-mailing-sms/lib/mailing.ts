// Pure ports of Odoo 20 mass_mailing_sms mailing.mailing decisions.
// Source: addons/mass_mailing_sms/models/mailing_mailing.py

export const SMS_MAILING_TYPE = 'sms';
export const MAIL_MAILING_TYPE = 'mail';

export const AB_TESTING_SMS_WINNER_SELECTIONS = ['manual', 'clicks_ratio'] as const;
export type AbTestingSmsWinnerSelection = (typeof AB_TESTING_SMS_WINNER_SELECTIONS)[number];

export const DEFAULT_AB_TESTING_SMS_WINNER_SELECTION: AbTestingSmsWinnerSelection = 'clicks_ratio';

/**
 * `default_get` (mailing_mailing.py:22-27): SMS mailings keep archives by default.
 */
export function applySmsDefaultKeepArchives<T extends { mailingType?: string; keepArchives?: boolean }>(
  values: T,
): Omit<T, 'keepArchives'> & { keepArchives: boolean } | T {
  if (values.mailingType === SMS_MAILING_TYPE) {
    return { ...values, keepArchives: true };
  }
  return values;
}

/**
 * `_compute_body_plaintext` (mailing_mailing.py:94-98): for SMS, template body wins.
 */
export function computeBodyPlaintext(input: {
  mailingType: string;
  smsTemplateBody: string | null;
  currentBodyPlaintext: string | null;
}): string | null {
  if (input.mailingType === SMS_MAILING_TYPE && input.smsTemplateBody != null) {
    return input.smsTemplateBody;
  }
  return input.currentBodyPlaintext;
}

export interface SmsIapFailureFlags {
  smsHasInsufficientCredit: boolean;
  smsHasUnregisteredAccount: boolean;
}

/**
 * `_compute_sms_has_iap_failure` (mailing_mailing.py:100-114): flags from trace failure types.
 */
export function computeSmsIapFailureFlags(
  failureTypes: readonly string[],
): SmsIapFailureFlags {
  return {
    smsHasInsufficientCredit: failureTypes.includes('sms_credit'),
    smsHasUnregisteredAccount: failureTypes.includes('sms_acc'),
  };
}

/**
 * `create` (mailing_mailing.py:120-127): use sms_subject as subject for SMS mailings.
 */
export function normalizeSmsSubjectOnCreate<T extends { mailingType?: string; smsSubject?: string; subject?: string }>(
  vals: T,
): T {
  if (vals.mailingType === SMS_MAILING_TYPE && vals.smsSubject) {
    return { ...vals, subject: vals.smsSubject };
  }
  return vals;
}

/** `_get_pretty_mailing_type` (mailing_mailing.py:383-386). */
export function getPrettyMailingType(mailingType: string): string | null {
  if (mailingType === SMS_MAILING_TYPE) {
    return 'SMS Text Message';
  }
  return null;
}

export interface SmsLinkPlaceholderInput {
  readonly baseUrl: string;
  readonly mailingId: number | null;
  readonly maxSmsId: number | null;
  readonly maxCode: string | null;
  /** Mailing.trace CODE_SIZE. */
  readonly traceCodeSize: number;
  /** link.tracker min code length (default 6 in Odoo). */
  readonly linkTrackerMinCodeLength: number;
  /** Next mailing id when mailing is not saved yet. */
  readonly nextMailingId: number | null;
}

export interface SmsLinkPlaceholders {
  readonly link: string;
  readonly unsubscribe: string;
}

/**
 * `get_sms_link_replacements_placeholders` (mailing_mailing.py:405-443).
 * Pure calculation of placeholder strings used by the SMS widget.
 */
export function getSmsLinkReplacementsPlaceholders(
  input: SmsLinkPlaceholderInput,
): SmsLinkPlaceholders {
  const smsIdLength = input.maxSmsId != null ? Math.max(String(input.maxSmsId).length, 5) : 5;
  const codeLength = input.maxCode != null ? input.maxCode.length + 1 : input.linkTrackerMinCodeLength;

  let mailingIdPlaceholderLength: number;
  if (input.mailingId != null) {
    mailingIdPlaceholderLength = String(input.mailingId).length;
  } else if (input.nextMailingId != null) {
    mailingIdPlaceholderLength = String(input.nextMailingId).length;
  } else {
    mailingIdPlaceholderLength = 1;
  }
  const mailingIdPlaceholder = 'x'.repeat(mailingIdPlaceholderLength);

  const baseUrl = input.baseUrl.replace(/\/$/, '');
  const optOutPath = `/sms/${mailingIdPlaceholder}/${'x'.repeat(input.traceCodeSize)}`;
  const optOutUrl = `${baseUrl}${optOutPath}`;
  return {
    link: `${baseUrl}/r/${'x'.repeat(codeLength)}/s/${'x'.repeat(smsIdLength)}`,
    unsubscribe: `\nSTOP SMS: ${optOutUrl}`,
  };
}

export interface AbTestingDescriptionValues {
  readonly abTestingWinnerSelection: AbTestingSmsWinnerSelection;
  readonly mailingType: string;
}

/** `_get_ab_testing_description_modifying_fields` adds sms winner selection. */
export const AB_TESTING_SMS_DESCRIPTION_FIELDS = ['ab_testing_sms_winner_selection'] as const;

/** `_get_default_ab_testing_campaign_values` (mailing_mailing.py:491-503). */
export function getDefaultAbTestingCampaignValues(input: {
  mailingType: string;
  smsSubject: string | null;
  abTestingSmsWinnerSelection: AbTestingSmsWinnerSelection;
  mailingId: number;
}): Record<string, unknown> | null {
  if (input.mailingType !== SMS_MAILING_TYPE) {
    return null;
  }
  const values: Record<string, unknown> = {
    abTestingSmsWinnerSelection: input.abTestingSmsWinnerSelection,
    mailingSmsIds: [input.mailingId],
  };
  if (input.smsSubject) {
    values['name'] = `A/B Test: ${input.smsSubject}`;
  }
  return values;
}

/** `_get_ab_testing_siblings_mailings` filter for SMS campaigns. */
export function isSmsAbTestingSibling(input: {
  mailingType: string;
  abTestingEnabled: boolean;
}): boolean {
  return input.mailingType === SMS_MAILING_TYPE && input.abTestingEnabled;
}


/**
 * `_compute_medium_id` (mailing_mailing.py:72-81): pick default UTM medium by mailing type.
 * The caller resolves xmlid refs to ids.
 */
export function computeMediumId(input: {
  mailingType: string;
  currentMediumXmlId: string | null;
  emailMediumXmlId: string;
  smsMediumXmlId: string;
}): 'email' | 'sms' | null {
  if (input.mailingType === MAIL_MAILING_TYPE) {
    if (!input.currentMediumXmlId || input.currentMediumXmlId === input.smsMediumXmlId) {
      return 'email';
    }
  }
  if (input.mailingType === SMS_MAILING_TYPE) {
    if (!input.currentMediumXmlId || input.currentMediumXmlId === input.emailMediumXmlId) {
      return 'sms';
    }
  }
  return null;
}

/**
 * `_compute_source_id` (mailing_mailing.py:83-88): SMS mailings default to the mass SMS source.
 */
export function shouldSetDefaultSmsSource(input: {
  mailingType: string;
  hasSource: boolean;
}): boolean {
  return input.mailingType === SMS_MAILING_TYPE && !input.hasSource;
}

/**
 * Constraint from `test_mailing_template_constrains`: templates are only supported for Email mailings.
 */
export function canBeMailingTemplate(mailingType: string): boolean {
  return mailingType === MAIL_MAILING_TYPE;
}

export interface SmsKpiValues {
  readonly title: string;
  readonly kpiFullname: string;
  readonly kpiCol1: { readonly value: string; readonly colSubtitle: string };
  readonly kpiCol2: { readonly value: string; readonly colSubtitle: string };
  readonly kpiCol3: { readonly value: string; readonly colSubtitle: string };
}

/**
 * `_prepare_statistics_email_values` SMS branch (mailing_mailing.py:333-365).
 */
export function prepareSmsStatisticsEmailValues(input: {
  mailingType: string;
  subject: string;
  expected: number;
  receivedRatio: number;
  delivered: number;
  clicksRatio: number;
  clicked: number;
  bouncedRatio: number;
  bounced: number;
}): SmsKpiValues | null {
  if (input.mailingType !== SMS_MAILING_TYPE) {
    return null;
  }
  const mailingTypeLabel = getPrettyMailingType(input.mailingType) ?? 'SMS Text Message';
  return {
    title: `24H Stats of ${mailingTypeLabel} "${input.subject}"`,
    kpiFullname: `Report for ${input.expected} ${mailingTypeLabel} Sent`,
    kpiCol1: { value: `${input.receivedRatio}%`, colSubtitle: `RECEIVED (${input.delivered})` },
    kpiCol2: { value: `${input.clicksRatio}%`, colSubtitle: `CLICKED (${input.clicked})` },
    kpiCol3: { value: `${input.bouncedRatio}%`, colSubtitle: `BOUNCED (${input.bounced})` },
  };
}
