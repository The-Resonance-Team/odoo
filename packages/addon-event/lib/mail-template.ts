// Pure ports of the event mail.template extensions.
// Source: odoo-old/addons/event/models/mail_template.py (pinned 67611077d3ee)
//   _search :10-21
//   unlink  :23-28
// The ORM search and unlink stay in the caller.

import { andDomain, type Domain } from './domain';

/**
 * `_search` (:10-21): with the `filter_template_on_event` context the
 * domain is ANDed with `model = event.registration`, emulating the reference
 * field filter. The returned prefix domain is the condition followed by the
 * input domain, which is the same AND.
 */
export function filterTemplateOnEventDomain(domain: Domain, filterOnEvent: boolean): Domain {
  return filterOnEvent ? andDomain(['model', '=', 'event.registration'], domain) : domain;
}

export interface TemplateRefRecord {
  readonly model: string;
  readonly id: number;
}

export interface TemplateUnlinkCleanup {
  /** Reference values of the deleted templates, `'model,id'`. */
  readonly templateRefs: string[];
  /** Models whose schedulers Odoo unlinks. */
  readonly targets: readonly string[];
  /** The search domain applied to each target. */
  readonly domain: Domain;
}

/** `unlink` (:23-28): after deleting templates, unlink the schedulers referencing them. */
export function planTemplateUnlinkCleanup(
  templates: readonly TemplateRefRecord[],
): TemplateUnlinkCleanup {
  const templateRefs = templates.map((template) => `${template.model},${template.id}`);
  return {
    templateRefs,
    targets: ['event.mail', 'event.type.mail'],
    domain: [['template_ref', 'in', templateRefs]],
  };
}
