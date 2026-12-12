import { describe, expect, test } from 'bun:test';
import {
  computeRegistrationMailTemplateDefaults,
  computeRegistrationMessageSubject,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_registration.py
// (pinned 67611077d3ee), _mail_template_default_values :441-448 and
// _message_compute_subject :449-461. No case in
// odoo-old/addons/event/tests covers these strings; expected values are
// transcribed from the source.

describe('computeRegistrationMailTemplateDefaults', () => {
  test('the inline template expressions and use_default_to', () => {
    expect(computeRegistrationMailTemplateDefaults()).toEqual({
      email_from:
        "{{ (object.event_id.organizer_id.email_formatted or object.event_id.company_id.email_formatted or user.email_formatted or '') }}",
      lang: '{{ object.event_id.lang or object.partner_id.lang }}',
      use_default_to: true,
    });
  });
});

describe('computeRegistrationMessageSubject', () => {
  test('a named attendee', () => {
    expect(
      computeRegistrationMessageSubject({
        name: 'Ada',
        eventName: 'Odoo Days',
        registrationId: 4n,
      }),
    ).toBe('Odoo Days - Registration for Ada');
  });

  test('an anonymous registration uses its id', () => {
    expect(
      computeRegistrationMessageSubject({ name: null, eventName: 'Odoo Days', registrationId: 4n }),
    ).toBe('Odoo Days - Registration #4');
    expect(
      computeRegistrationMessageSubject({ name: '', eventName: 'Odoo Days', registrationId: 4n }),
    ).toBe('Odoo Days - Registration #4');
  });
});
