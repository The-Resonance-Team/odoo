// Pure ports of the SMS parts of Odoo 20 mail.thread.
// Source: odoo-old/addons/sms/models/mail_thread.py (pinned 67611077d3ee):
// - _compute_message_has_sms_error :20-40
// - _search_message_has_sms_error  :42-45
// - message_post                   :47-53
// - _message_sms_schedule_mass     :55-77
// - _message_sms                  :96-136
// and sms_content_to_rendered_html (addons/sms/tools/sms_tools.py:8-14),
// html_escape = markupsafe.escape and create_link (odoo/tools/mail.py:613-614).
// ORM recordsets, searches, creates, sends and the html2plaintext conversion
// stay in the caller.

import {
  formatPhoneNumber,
  type CountryPhoneInfo,
  type PhoneNumberProvider,
} from '@odoo/addon-phone-validation';

import type { Domain } from './domain';

// markupsafe.escape (odoo/tools/misc.py:1274).
const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&#34;',
  "'": '&#39;',
};

function htmlEscape(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

// TEXT_URL_ALLOWED_GROUP and TEXT_URL_REGEX (odoo/tools/mail.py:515-519).
// Python's \w is Unicode-aware, hence the letter/number properties.
const TEXT_URL_ALLOWED_GROUP = String.raw`(?:[\p{L}\p{N}_@:%+&~#=/-]|[.,][^\s](?!$))`;
const TEXT_URL_REGEX = new RegExp(
  String.raw`https?://${TEXT_URL_ALLOWED_GROUP}+(?:\?(?:[^\s.,]|[.,][^\s](?!$))+)?`,
  'gu',
);

// create_link (odoo/tools/mail.py:613-614).
function createLink(url: string, label: string): string {
  return `<a href="${url}" target="_blank" rel="noreferrer noopener">${label}</a>`;
}

/**
 * sms_content_to_rendered_html (sms_tools.py:8-14): the plain text is escaped,
 * every URL found in the original text becomes a clickable link, and newlines
 * become <br/>. Returns the HTML the source returns (a Markup string).
 */
export function smsContentToRenderedHtml(text: string): string {
  const urls = text.match(TEXT_URL_REGEX) ?? [];
  let escaped = htmlEscape(text);
  for (const url of urls) {
    escaped = escaped.split(url).join(createLink(url, url));
  }
  return escaped.replace(/\r?\n|\r/g, '<br/>');
}

export interface SmsMessagePostPlan {
  /** The body handed to super().message_post. */
  readonly body: string;
  /** The SMS content kwarg; null when the message is not an SMS. */
  readonly smsContent: string | null;
}

/**
 * message_post (mail_thread.py:47-53): an SMS message keeps the original body
 * as sms_content and posts the rendered HTML body; any other type is
 * unchanged.
 */
export function planSmsMessagePost(body: string, messageType: string): SmsMessagePostPlan {
  if (messageType === 'sms') {
    return { body: smsContentToRenderedHtml(body), smsContent: body };
  }
  return { body, smsContent: null };
}

/**
 * _compute_message_has_sms_error (mail_thread.py:20-40): the SQL groups
 * exception SMS notifications by message res_id for the current author and
 * model; each record is flagged when its origin id has a positive count.
 * originIds are record._origin.id, counts are the fetched (res_id, count)
 * rows.
 */
export function computeMessageHasSmsError(
  originIds: readonly bigint[],
  countsByResId: readonly (readonly [bigint, number])[],
): Map<bigint, boolean> {
  const counts = new Map(countsByResId);
  return new Map(originIds.map((id) => [id, Boolean(counts.get(id) ?? 0)]));
}

/**
 * _search_message_has_sms_error (mail_thread.py:42-45): only 'in' is
 * supported; the domain requires the message to have an SMS error and the
 * current user to be its author.
 */
export function searchMessageHasSmsError(
  operator: string,
  currentPartnerId: bigint,
): Domain | null {
  if (operator !== 'in') {
    return null;
  }
  return [
    '&',
    ['message_ids.has_sms_error', '=', true],
    ['message_ids.author_id', '=', currentPartnerId],
  ];
}

/**
 * `_phone_format(number=number) or number` for SMS numbers: a number that
 * cannot be formatted is kept as given; an empty number stays Odoo False.
 */
export function formatSmsNumber<Parsed>(
  number: string | null | undefined,
  country: CountryPhoneInfo | null,
  provider: PhoneNumberProvider<Parsed>,
): string | null {
  if (!number) {
    return null;
  }
  return formatPhoneNumber(number, country, provider) || number;
}

export interface PhoneRecipientInfo {
  /** The ids of info['partner'] (empty when there is no partner). */
  readonly partnerIds: readonly bigint[];
  /** info['number']. */
  readonly number?: string | null;
  /** info['sanitized']. */
  readonly sanitized?: string | null;
}

export interface MessageSmsRecipientValues {
  /** The number_field argument; a name or null/empty. */
  readonly numberField?: string | null;
  /** partner_ids; null is Odoo False (the default), an array is a list. */
  readonly partnerIds?: readonly bigint[] | null;
  /** sms_numbers; null is Odoo None. */
  readonly smsNumbers?: readonly (string | null)[] | null;
  /** sms_pid_to_number. */
  readonly smsPidToNumber?: ReadonlyMap<bigint, string> | null;
  /** _phone_get_recipients_info(force_field=number_field)[self.id]. */
  readonly info: PhoneRecipientInfo;
}

export interface MessageSmsRecipients {
  readonly partnerIds: readonly bigint[];
  readonly smsNumbers: readonly (string | null)[];
  readonly smsPidToNumber: ReadonlyMap<bigint, string>;
}

/**
 * _message_sms (mail_thread.py:96-136), the recipient preparation: when a
 * number field is forced, or no partner/number was given, the record's phone
 * info fills the first partner's number (or adds the number when there is no
 * partner), the info partners are prepended to partner_ids, and a missing
 * number becomes the single falsy entry that produces a fixable failed
 * notification.
 */
export function planMessageSmsRecipients(values: MessageSmsRecipientValues): MessageSmsRecipients {
  const smsPidToNumber = new Map(values.smsPidToNumber ?? []);
  let partnerIds: readonly bigint[] = values.partnerIds ?? [];
  let smsNumbers: readonly (string | null)[] | null = values.smsNumbers ?? null;
  const infoPartnerIds = values.info.partnerIds;
  const infoNumber = values.info.sanitized || values.info.number || '';

  if (values.numberField || (values.partnerIds == null && values.smsNumbers == null)) {
    if (infoPartnerIds.length > 0 && infoNumber) {
      smsPidToNumber.set(infoPartnerIds[0], infoNumber);
    }
    if (infoPartnerIds.length > 0) {
      partnerIds = [...infoPartnerIds, ...partnerIds];
    } else if (infoNumber) {
      smsNumbers = [infoNumber, ...(smsNumbers ?? [])];
    } else if (!smsNumbers || smsNumbers.length === 0) {
      smsNumbers = [null];
    }
  }
  return { partnerIds, smsNumbers: smsNumbers ?? [], smsPidToNumber };
}

export interface SmsScheduleMassValues {
  readonly resModel: string;
  readonly resIds: readonly bigint[];
  readonly body?: string | null;
  /** The optional sms.template id. */
  readonly templateId?: bigint | null;
  /** Extra composer values merged over the fixed ones. */
  readonly composerValues?: Readonly<Record<string, unknown>>;
}

export interface SmsScheduleMassPlan {
  /** The sms.composer context. */
  readonly context: Readonly<Record<string, unknown>>;
  /** The sms.composer create values. */
  readonly createValues: Readonly<Record<string, unknown>>;
}

/**
 * _message_sms_schedule_mass (mail_thread.py:55-77): the mass composer
 * context names the record model and ids, forces mass mode, carries the
 * template id (False without one) and the body only when no template is
 * given; the create values keep the log and disable forced sending, with
 * caller values overriding them.
 */
export function planSmsScheduleMass(values: SmsScheduleMassValues): SmsScheduleMassPlan {
  const context: Record<string, unknown> = {
    default_res_model: values.resModel,
    default_composition_mode: 'mass',
    default_template_id: values.templateId ?? false,
    default_res_ids: values.resIds,
  };
  if (values.body && !values.templateId) {
    context.default_body = values.body;
  }
  return {
    context,
    createValues: {
      mass_force_send: false,
      mass_keep_log: true,
      ...(values.composerValues ?? {}),
    },
  };
}
