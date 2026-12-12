// Pure ports of the mail scheduler values shared by event.mail and
// event.type.mail.
// Source: odoo-old/addons/event/models/event_mail.py (pinned 67611077d3ee)
//   _compute_notification_type         :106-108
//   _template_model_by_notification_type :383-386
//   _prepare_event_mail_values         :388-395
// and odoo-old/addons/event/models/event_type_mail.py
//   _compute_notification_type :32-35
//   _prepare_event_mail_values :37-44

export type NotificationType = 'mail';

/** `_compute_notification_type` (event_mail.py:106-108, event_type_mail.py:32-35). */
export function computeNotificationType(): NotificationType {
  return 'mail';
}

/** `_template_model_by_notification_type` (event_mail.py:383-386). */
export function templateModelByNotificationType(_notificationType: NotificationType): string {
  // Only 'mail' exists today, so the model is constant.
  return 'mail.template';
}

export interface EventMailValuesInput {
  readonly intervalNbr: number;
  readonly intervalUnit: string;
  readonly intervalType: string;
  readonly templateModel: string;
  readonly templateId: number;
}

export interface EventMailValues {
  readonly intervalNbr: number;
  readonly intervalUnit: string;
  readonly intervalType: string;
  /** Odoo Reference value, `'model,id'`. */
  readonly templateRef: string;
}

/**
 * `_prepare_event_mail_values` (event_mail.py:388-395, event_type_mail.py:37-44):
 * the event.mail values copied from a scheduler or a type line.
 */
export function prepareEventMailValues(input: EventMailValuesInput): EventMailValues {
  return {
    intervalNbr: input.intervalNbr,
    intervalUnit: input.intervalUnit,
    intervalType: input.intervalType,
    templateRef: `${input.templateModel},${input.templateId}`,
  };
}
