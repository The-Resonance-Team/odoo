// Shared Odoo selection values for the event addon ports.
// Source: odoo-old/addons/event/models/event_registration.py (state,
// :71-81) and event_question.py (question_type, :14-21), pinned
// 67611077d3ee.

/** `event.registration.state`: draft, open, done, cancel. */
export type RegistrationState = 'draft' | 'open' | 'done' | 'cancel';

/** `event.question.question_type`: the six selection values. */
export type QuestionType =
  | 'simple_choice'
  | 'text_box'
  | 'name'
  | 'email'
  | 'phone'
  | 'company_name';
