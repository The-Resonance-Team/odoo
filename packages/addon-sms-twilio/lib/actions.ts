// Pure action dictionaries shared by the SMS Twilio helpers.
// Source: odoo-old/addons/sms_twilio (pinned 67611077d3ee):
//   models/res_company.py:38-47             (manage window action)
//   wizard/sms_twilio_account_manage.py:63-72 (reload window action)
//   wizard/sms_twilio_account_manage.py:102-114 (close and notification)
// The ORM context objects and translations stay in the caller.

export type NotificationType = 'success' | 'danger' | 'warning' | 'info';

export interface DisplayNotificationParams {
  readonly title: string;
  readonly message: string;
  readonly type: NotificationType;
  readonly sticky: boolean;
}

export interface ClientNotificationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: DisplayNotificationParams;
}

/** `_display_notification` (wizard:105-114): the display_notification action dict. */
export function buildDisplayNotification(
  notifType: NotificationType,
  message: string,
  title = 'Twilio SMS',
): ClientNotificationAction {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: { title, message, type: notifType, sticky: false },
  };
}

export interface WindowAction {
  readonly type: 'ir.actions.act_window';
  readonly name: string;
  readonly res_model: string;
  readonly res_id: number | false;
  readonly context: Readonly<Record<string, unknown>>;
  readonly views: readonly (readonly [false, 'form'])[];
  readonly view_mode: 'form';
  readonly target: 'new';
}

export interface WindowActionInput {
  readonly name: string;
  readonly resModel: string;
  readonly resId?: number | false;
  readonly context?: Readonly<Record<string, unknown>>;
}

/**
 * The `ir.actions.act_window` dict returned by the company button
 * (res_company.py:38-47) and the reload button (wizard:63-72): one form view,
 * target new, the given context.
 */
export function buildWindowAction(input: WindowActionInput): WindowAction {
  return {
    type: 'ir.actions.act_window',
    name: input.name,
    res_model: input.resModel,
    res_id: input.resId ?? false,
    context: input.context ?? {},
    views: [[false, 'form']],
    view_mode: 'form',
    target: 'new',
  };
}

export interface CloseWindowAction {
  readonly type: 'ir.actions.act_window_close';
}

/** `action_save` (wizard:102-103). */
export function buildCloseWindowAction(): CloseWindowAction {
  return { type: 'ir.actions.act_window_close' };
}
