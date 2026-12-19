// Pure ports of the event_sms notification-type extension.
// Source: odoo-old/addons/event_sms/models/ (pinned 67611077d3ee)
//   event_mail.py:      _compute_notification_type :10-13
//                       _template_model_by_notification_type :27-30
//   event_type_mail.py: _compute_notification_type :10-13
// and the extended event methods
//   odoo-old/addons/event/models/event_mail.py:
//     _compute_notification_type :105-108
//     _template_model_by_notification_type :383-386
//   odoo-old/addons/event/models/event_type_mail.py:
//     _compute_notification_type :31-34

import { templateModelByNotificationType as eventTemplateModelByNotificationType } from '@odoo/addon-event/mail';

/** The notification types after event_sms: event's mail plus sms. */
export type EventSmsNotificationType = 'mail' | 'sms';

export type EventTemplateModelMap = Readonly<Record<EventSmsNotificationType, string>>;

/**
 * `_compute_notification_type` (event_mail.py:10-13, event_type_mail.py:10-13):
 * super() first assigns 'mail' (event_mail.py:105-108, event_type_mail.py:31-34),
 * then every scheduler whose template reference is an sms.template becomes
 * 'sms'. The other ones keep 'mail'.
 */
export function computeEventSmsNotificationType(
  templateRefModel: string | null | undefined,
): EventSmsNotificationType {
  return templateRefModel === 'sms.template' ? 'sms' : 'mail';
}

/**
 * `_template_model_by_notification_type` (event_mail.py:27-30): the super map
 * (event_mail.py:383-386) gains sms -> sms.template.
 */
export const EVENT_TEMPLATE_MODELS: EventTemplateModelMap = {
  mail: eventTemplateModelByNotificationType('mail'),
  sms: 'sms.template',
};

/** The map lookup of `_template_model_by_notification_type` (event_mail.py:27-30). */
export function templateModelByNotificationType(type: EventSmsNotificationType): string {
  return EVENT_TEMPLATE_MODELS[type];
}
