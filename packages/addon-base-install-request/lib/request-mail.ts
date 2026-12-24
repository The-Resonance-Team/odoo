// Pure port of the mail side of base_install_request's request wizard.
// Source: odoo-old/addons/base_install_request/wizard/base_module_install_request.py
// (action_send_request:29-68). Creating and sending mail.mail stay with the
// caller.

/** `Module Activation Request for "<desc>"` (:46, :54). */
export function requestMailSubject(moduleShortdesc: string): string {
  return `Module Activation Request for "${moduleShortdesc}"`;
}

/** The `add_context` of `_render_encapsulate` (:42-47). */
export function buildRequestNotificationContext(moduleShortdesc: string): {
  readonly model_description: string;
} {
  return { model_description: requestMailSubject(moduleShortdesc) };
}

/**
 * `self.user_id.email_formatted or self.env.user.email_formatted` (:52).
 * null stands for Odoo's False when both are empty.
 */
export function requestEmailFrom(
  userEmailFormatted: string | null | undefined,
  currentUserEmailFormatted: string | null | undefined,
): string | null {
  return userEmailFormatted || currentUserEmailFormatted || null;
}

/** An Odoo (4, id) link command. */
export type LinkCommand = readonly [4, number];

export interface RequestMailInput {
  /** The rendered, encapsulated mail body. */
  readonly mailBodyHtml: string;
  readonly moduleShortdesc: string;
  readonly partnerId: number;
  readonly userEmailFormatted: string | null;
  readonly currentUserEmailFormatted: string | null;
}

/** The `mail.mail` values of `action_send_request` (:49-55). */
export interface RequestMailValues {
  readonly auto_delete: true;
  readonly body_html: string;
  readonly email_from: string | null;
  readonly recipient_ids: readonly LinkCommand[];
  readonly subject: string;
}

export function buildRequestMailValues(input: RequestMailInput): RequestMailValues {
  return {
    auto_delete: true,
    body_html: input.mailBodyHtml,
    email_from: requestEmailFrom(input.userEmailFormatted, input.currentUserEmailFormatted),
    recipient_ids: [[4, input.partnerId]],
    subject: requestMailSubject(input.moduleShortdesc),
  };
}

/** The success notification `action_send_request` returns (:60-68). */
export interface RequestSentNotification {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'success';
    readonly message: 'Request sent';
    readonly next: { readonly type: 'ir.actions.act_window_close' };
  };
}

export function buildRequestSentNotification(): RequestSentNotification {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'success',
      message: 'Request sent',
      next: { type: 'ir.actions.act_window_close' },
    },
  };
}
