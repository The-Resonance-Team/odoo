// Public entry point: pure ports of Odoo 20 event_sms. Implementation lives in
// lib/ and is private (packages/README.md). ORM writes, mail and UTM wiring,
// data, views and assets are not ported; docs/diff/event-sms.md maps every
// method to ported, gap or out of scope.

export type { EventSmsNotificationType, EventTemplateModelMap } from './lib/notification-type';

export {
  computeEventSmsNotificationType,
  EVENT_TEMPLATE_MODELS,
  templateModelByNotificationType,
} from './lib/notification-type';

export type {
  EventBasedForRegistrationsInput,
  EventBasedForRegistrationsPlan,
} from './lib/event-mail-sms';

export { planEventBasedForRegistrations, planEventMailSmsSend } from './lib/event-mail-sms';

export type {
  EventMailRegistrationRow,
  EventMailRegistrationSmsSend,
  ExecuteOnRegistrationsPlan,
} from './lib/event-mail-registration';

export { planExecuteOnRegistrationsSms } from './lib/event-mail-registration';

export { filterSmsTemplateOnEventDomain, planSmsTemplateUnlinkCleanup } from './lib/sms-template';
