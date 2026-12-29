// Pure port of Odoo 20 `mass_mailing_event` event.registration behavior
// (`models/event_registration.py`): `_mailing_enabled` and
// `_mailing_get_default_domain`.
//
// Sources:
//   odoo-old/addons/mass_mailing_event/models/event_registration.py:8-18

import { parsePythonLiteral } from './python-literal';

/** `EventRegistration._mailing_enabled` (`event_registration.py:10`). */
export const MAILING_ENABLED = true;

/**
 * `_mailing_get_default_domain` (`event_registration.py:12-18`): when the
 * context carries a default mailing model id matching the mailing's model and
 * a default domain string, parse and return it; otherwise the attendee default
 * domain `[('state', 'not in', ['cancel', 'draft'])]`.
 */
export function getDefaultMailingDomain(input: {
  readonly defaultMailingModelId?: number | null;
  readonly mailingModelId: number;
  readonly defaultMailingDomain?: string | null;
}): unknown {
  if (
    input.defaultMailingModelId &&
    input.mailingModelId === input.defaultMailingModelId &&
    input.defaultMailingDomain
  ) {
    return parsePythonLiteral(input.defaultMailingDomain);
  }
  return [['state', 'not in', ['cancel', 'draft']]];
}
