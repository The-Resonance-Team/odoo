// Pure ports of the SMS parts of Odoo 20 mail.scheduled.message.
// Source: odoo-old/addons/sms/models/mail_scheduled_message.py (pinned
// 67611077d3ee):
// - _post_message_send :18-28
// - open_edit_form     :30-48
// The send_method selection (:8-16) is storage/data. The sms.composer call,
// the xmlid resolution and the html2plaintext conversion stay in the caller.

/** _post_message_send values; body is already plaintext. */
export interface ScheduledMessagePostValues {
  /** mail.scheduled.message.send_method: 'email' or 'sms'. */
  readonly sendMethod: string;
  /**
   * html2plaintext(body, include_references=False) when body is a str, the
   * body itself otherwise. The conversion is not ported.
   */
  readonly bodyPlain: string | null;
  readonly isNote: boolean;
  /** ir.model.data id of mail.mt_note. */
  readonly noteSubtypeId: bigint | null;
}

export type ScheduledMessagePostPlan =
  | { readonly kind: 'sms'; readonly body: string | null; readonly subtypeId: bigint | null }
  | { readonly kind: 'default' };

/**
 * _post_message_send (mail_scheduled_message.py:18-28): an SMS scheduled
 * message sends the plaintext body through the SMS composer comment action,
 * with the note subtype when it is a note and no subtype otherwise. Other send
 * methods keep the base behavior.
 */
export function planScheduledMessagePost(
  values: ScheduledMessagePostValues,
): ScheduledMessagePostPlan {
  if (values.sendMethod === 'sms') {
    return {
      kind: 'sms',
      body: values.bodyPlain,
      subtypeId: values.isNote ? values.noteSubtypeId : null,
    };
  }
  return { kind: 'default' };
}

export interface ScheduledMessageEditFormValues {
  readonly sendMethod: string;
  readonly id: bigint;
  /** html2plaintext(body) when body is a str, the body itself otherwise. */
  readonly bodyPlain: string | null;
}

/** The ir.actions.act_window the source returns, with Odoo's key names. */
export interface ScheduledMessageEditFormAction {
  readonly name: 'Edit Scheduled SMS';
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'sms.composer';
  readonly view_mode: 'form';
  readonly views: readonly (readonly [false, 'form'])[];
  readonly target: 'new';
  readonly context: {
    readonly default_mail_scheduled_message_id: bigint;
    readonly default_body: string | null;
    readonly dialog_size: 'medium';
  };
}

/**
 * open_edit_form (mail_scheduled_message.py:30-48): an SMS scheduled message
 * opens the SMS composer prefilled from the scheduled message; other send
 * methods keep the base action. name is the English source text (translated
 * by the caller).
 */
export function planScheduledMessageEditForm(
  values: ScheduledMessageEditFormValues,
): ScheduledMessageEditFormAction | null {
  if (values.sendMethod !== 'sms') {
    return null;
  }
  return {
    name: 'Edit Scheduled SMS',
    type: 'ir.actions.act_window',
    res_model: 'sms.composer',
    view_mode: 'form',
    views: [[false, 'form']],
    target: 'new',
    context: {
      default_mail_scheduled_message_id: values.id,
      default_body: values.bodyPlain,
      dialog_size: 'medium',
    },
  };
}
