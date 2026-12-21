// The log-mail-content plan of the mail plugin controller.
// Source: odoo-old/addons/mail_plugin/controllers/mail_plugin.py (pinned
// 67611077d3ee): log_mail_content :135-184.

import { MAIL_PLUGIN_ALLOWED_MODELS } from './access';
import { b64decodeOrNull } from './base64';
import { escapeMarkup } from './markup';

export interface LogMailInput {
  readonly model: string;
  readonly resId: number;
  /** Raw HTML content of the email body. */
  readonly body: string;
  readonly emailFrom?: string | null;
  readonly emailTo?: string | null;
  readonly emailCc?: string | null;
  readonly subject?: string | null;
  /** Timestamp in milliseconds (:148). */
  readonly timestamp: number;
  readonly applicationName: string;
  readonly userName: string;
  readonly userId: number;
  /** `format_date(env, date)` for the local date of the timestamp. */
  readonly formattedDate: string;
  readonly attachments?: readonly (readonly [string, string])[] | null;
  readonly allowedModels?: readonly string[];
}

/** The message_post values the controller builds (:175-183). */
export interface LogMailValues {
  readonly subject: string | null;
  readonly body: string;
  readonly email_from: string | null;
  readonly attachments: readonly (readonly [string, Uint8Array])[] | null;
  readonly message_type: 'email';
  readonly incoming_email_to: string | null;
  readonly incoming_email_cc: string | null;
}

export type LogMailPlan =
  | {
      readonly kind: 'forbidden';
      readonly model: string;
      readonly resId: number;
      readonly allowedModels: readonly string[];
    }
  | {
      readonly kind: 'post';
      readonly model: string;
      readonly resId: number;
      /** `int(timestamp / 1000)`: the epoch seconds the date comes from. */
      readonly timestampSeconds: number;
      readonly values: LogMailValues;
    };

/**
 * `int(timestamp / 1000)` (mail_plugin.py:165): Python int division
 * truncates toward zero. The local date and `format_date` stay the caller's.
 */
export function mailTimestampSeconds(timestampMs: number): number {
  return Math.trunc(timestampMs / 1000);
}

/**
 * The attachment decoding of :159-163: each (filename, base64 content) pair
 * becomes (filename, bytes). Odoo raises binascii.Error on invalid base64;
 * the port throws instead. A falsy input stays null, an empty list stays [].
 */
export function decodeAttachments(
  attachments: readonly (readonly [string, string])[] | null | undefined,
): readonly (readonly [string, Uint8Array])[] | null {
  if (!attachments) {
    return null;
  }
  return attachments.map(([name, content]) => {
    const decoded = b64decodeOrNull(content);
    if (!decoded) {
      throw new Error(`Invalid base64 content for attachment ${name}`);
    }
    return [name, new Uint8Array(decoded)] as const;
  });
}

/**
 * `log_mail_content(...)` (:135-184): the write whitelist is checked first,
 * then the email body becomes `Sent on` info + the raw HTML body + the
 * `Logged from` footer, with every interpolated value escaped as Markup
 * does. message_post itself is the caller's.
 */
export function planLogMail(input: LogMailInput): LogMailPlan {
  const allowedModels = input.allowedModels ?? MAIL_PLUGIN_ALLOWED_MODELS;
  if (!allowedModels.includes(input.model)) {
    return { kind: 'forbidden', model: input.model, resId: input.resId, allowedModels };
  }
  const attachments = decodeAttachments(input.attachments);
  const info = `<span>${escapeMarkup(`Sent on: ${input.formattedDate}`)}</span><br/>`;
  const title = `${input.userName} #${input.userId}`;
  const user = `by ${input.userName}`;
  const footer =
    `<br/><br/> ${escapeMarkup('Logged from')} <b>${escapeMarkup(input.applicationName)}</b>` +
    ` <i title="${escapeMarkup(title)}">${escapeMarkup(user)}</i>`;
  return {
    kind: 'post',
    model: input.model,
    resId: input.resId,
    timestampSeconds: mailTimestampSeconds(input.timestamp),
    values: {
      subject: input.subject ?? null,
      body: info + input.body + footer,
      email_from: input.emailFrom ?? null,
      attachments,
      message_type: 'email',
      incoming_email_to: input.emailTo ?? null,
      incoming_email_cc: input.emailCc ?? null,
    },
  };
}
