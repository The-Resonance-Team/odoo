// Pure ports of the event_sms sms.template extensions.
// Source: odoo-old/addons/event_sms/models/sms_template.py (pinned
// 67611077d3ee):
//   _search :10-21
//   unlink  :23-28
// and the identical event extensions
//   odoo-old/addons/event/models/mail_template.py:
//   _search :10-21, unlink :23-28
// The ORM search and unlink stay in the caller.

import {
  filterTemplateOnEventDomain,
  planTemplateUnlinkCleanup,
  type TemplateRefRecord,
  type TemplateUnlinkCleanup,
} from '@odoo/addon-event/mail';
import type { Domain } from '@odoo/addon-mail';

/**
 * `_search` (sms_template.py:10-21): with the `filter_template_on_event`
 * context, the domain is ANDed with model = event.registration to emulate the
 * reference-field filter the ORM cannot express. event's mail.template has the
 * same hack (mail_template.py:10-21), ported as
 * `filterTemplateOnEventDomain`; the returned prefix domain is that AND.
 */
export function filterSmsTemplateOnEventDomain(domain: Domain, filterOnEvent: boolean): Domain {
  return filterTemplateOnEventDomain(domain, filterOnEvent);
}

/**
 * `unlink` (sms_template.py:23-28): after deleting the SMS templates, the
 * event.mail and event.type.mail schedulers whose template_ref is one of the
 * deleted `'sms.template,id'` references are unlinked too. event's
 * mail.template unlink does the same (mail_template.py:23-28), ported as
 * `planTemplateUnlinkCleanup`; the sudo searches and unlinks are the caller's.
 */
export function planSmsTemplateUnlinkCleanup(
  templates: readonly TemplateRefRecord[],
): TemplateUnlinkCleanup {
  return planTemplateUnlinkCleanup(templates);
}
