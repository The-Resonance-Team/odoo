// Pure ports of mail.message construction helpers.
// Source: odoo-old/addons/mail/models/mail_message.py:
// - _filter_empty:1513-1517 and _get_empty_domain:1519-1530
// - _get_message_id:1546-1556
// - _is_thread_message:1558-1563

import { isHtmlEmpty } from './html';

export interface EmptyMessageValues {
  /** mail.message.body; null is Odoo False. */
  readonly body: string | null | undefined;
  /** attachment_ids count. */
  readonly attachmentCount: number;
  /** ended_poll_ids count. */
  readonly endedPollCount: number;
  /** started_poll_ids count. */
  readonly startedPollCount: number;
  /** subtype_id.description; null is Odoo False. */
  readonly subtypeDescription: string | null | undefined;
}

// Domain('body', '=like', '<span class="o-mail-Message-edited"%></span>'): SQL
// LIKE keeps its % wildcard, so any suffix is allowed before '>'.
const EDITED_BODY_REGEX = /^<span class="o-mail-Message-edited"[\s\S]*><\/span>$/;

/**
 * _filter_empty (mail_message.py:1513-1517) over _get_empty_domain
 * (:1519-1530): a message is void when it has no attachment, no poll, no
 * subtype description, an empty or edited body, and the body is HTML-empty.
 * Odoo's '=' False on a char matches NULL or '', which the port keeps.
 */
export function isEmptyMessage(values: EmptyMessageValues): boolean {
  const body = values.body ?? '';
  const bodyMatchesDomain = body === '' || EDITED_BODY_REGEX.test(body);
  return (
    values.attachmentCount === 0 &&
    bodyMatchesDomain &&
    values.endedPollCount === 0 &&
    values.startedPollCount === 0 &&
    !values.subtypeDescription &&
    isHtmlEmpty(body)
  );
}

export interface ThreadMessageInput {
  /** The mail.message recordset: null when empty (self is falsey). */
  readonly message: { readonly model: string | null; readonly resId: number | null } | null;
  /** The thread argument, when given. */
  readonly thread?: { readonly model: string | null; readonly ids: readonly number[] } | null;
}

/**
 * _is_thread_message (mail_message.py:1558-1563): a message is a thread
 * message when it has a model other than mail.thread and a truthy res_id. An
 * empty message recordset falls back to the thread's model and first id.
 */
export function isThreadMessage(input: ThreadMessageInput): boolean {
  const resModel = input.message ? input.message.model : (input.thread?.model ?? null);
  const resId = input.message ? input.message.resId : (input.thread?.ids[0] ?? null);
  return Boolean(resModel && resModel !== 'mail.thread' && resId);
}

export interface MessageIdTokenValues {
  /** values.get('reply_to_force_new', False) is True. */
  readonly replyToForceNew: boolean;
  readonly model: string | null;
  readonly resId: number | null;
  /** _is_thread_message() for the same values. */
  readonly isThreadMessage: boolean;
}

/**
 * _get_message_id (mail_message.py:1546-1556), the pure token: force-new
 * replies use 'reply_to', thread messages use '<res_id>-<model>' and private
 * messages use 'private'. Odoo formats the values dict for the thread token;
 * the port formats the resolved values instead. The random/time/hostname
 * suffix of generate_tracking_message_id is not deterministic and not ported.
 */
export function computeMessageIdToken(values: MessageIdTokenValues): string {
  if (values.replyToForceNew === true) {
    return 'reply_to';
  }
  if (values.model && values.resId && values.isThreadMessage) {
    return values.resId + '-' + values.model;
  }
  return 'private';
}
