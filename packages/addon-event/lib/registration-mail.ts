// Pure ports of event.registration mail defaults and subject.
// Source: odoo-old/addons/event/models/event_registration.py (pinned
// 67611077d3ee):
//   _mail_template_default_values :441-448
//   _message_compute_subject      :449-461
// Template rendering, translation and sending stay in the caller.

export interface RegistrationMailTemplateDefaults {
  readonly email_from: string;
  readonly lang: string;
  readonly use_default_to: true;
}

/** `_mail_template_default_values` (:441-448): the inline template expressions. */
export function computeRegistrationMailTemplateDefaults(): RegistrationMailTemplateDefaults {
  return {
    email_from:
      "{{ (object.event_id.organizer_id.email_formatted or object.event_id.company_id.email_formatted or user.email_formatted or '') }}",
    lang: '{{ object.event_id.lang or object.partner_id.lang }}',
    use_default_to: true,
  };
}

export interface RegistrationMessageSubjectValues {
  readonly name: string | null;
  readonly eventName: string;
  readonly registrationId: bigint;
}

/**
 * `_message_compute_subject` (:449-461): the attendee name when set, else the
 * registration id. English only; Odoo translates the format string.
 */
export function computeRegistrationMessageSubject(
  values: RegistrationMessageSubjectValues,
): string {
  if (values.name) {
    return `${values.eventName} - Registration for ${values.name}`;
  }
  return `${values.eventName} - Registration #${values.registrationId}`;
}
