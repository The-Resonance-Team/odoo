// The record redirect decision of the mail plugin controller.
// Source: odoo-old/addons/mail_plugin/controllers/mail_plugin.py (pinned
// 67611077d3ee): redirect_to_record :74-78.

import { MAIL_PLUGIN_ALLOWED_MODELS } from './access';

export interface RecordRedirectInput {
  readonly model: string;
  /** `int(record_id)`; the HTTP layer parses the string, so it is the caller's. */
  readonly recordId: number;
  readonly allowedModels?: readonly string[];
}

export type RecordRedirectPlan =
  | { readonly kind: 'forbidden'; readonly model: string }
  | { readonly kind: 'redirect'; readonly model: string; readonly recordId: number };

/**
 * `redirect_to_record(model, record_id)` (:74-78): a model outside the read
 * whitelist is Forbidden; otherwise the record is redirected to. The
 * `MailController._redirect_to_record` target is caller-supplied.
 */
export function planRecordRedirect(input: RecordRedirectInput): RecordRedirectPlan {
  const allowedModels = input.allowedModels ?? MAIL_PLUGIN_ALLOWED_MODELS;
  if (!allowedModels.includes(input.model)) {
    return { kind: 'forbidden', model: input.model };
  }
  return { kind: 'redirect', model: input.model, recordId: input.recordId };
}
