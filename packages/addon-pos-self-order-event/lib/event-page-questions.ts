// Pure ports of the event page question and answer helpers.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee):
//   eventQuestions        :48-54
//   ticketForms           :65-74
//   isTextInput           :78-82
//   isUserDataFields      :83-85
//   getInputProps         :86-95
//   validateQuestion      :97-111
//   validateAnswers       :113-122
//   markTouched           :124-126
//   getFieldKey           :128-133
//   getFieldErrorClass    :135-145
// The email/phone validators are the point_of_sale utils imported at :5.

import type { QuestionType } from '@odoo/addon-event';

import type { EventQuestion, TicketDetails, TicketForm, TicketQuantities } from './types';

export interface EventQuestions {
  readonly all: readonly EventQuestion[];
  /** Questions asked once per order (`once_per_order`). */
  readonly global: readonly EventQuestion[];
  /** Questions asked per ticket form. */
  readonly ticket: readonly EventQuestion[];
}

/** `eventQuestions` (:48-54). */
export function groupEventQuestions(questions: readonly EventQuestion[]): EventQuestions {
  return {
    all: questions,
    global: questions.filter((question) => question.oncePerOrder),
    ticket: questions.filter((question) => !question.oncePerOrder),
  };
}

/** `ticketForms` (:65-74): one form per bought ticket, indexes 1..qty. */
export function ticketForms(
  tickets: readonly { readonly id: number; readonly name: string }[],
  quantities: TicketQuantities,
): TicketForm[] {
  return tickets.flatMap((ticket) => {
    const qty = quantities[ticket.id] || 0;
    return Array.from({ length: qty }, (_, position) => ({
      ticketId: ticket.id,
      ticketName: ticket.name,
      index: position + 1,
    }));
  });
}

const TEXT_INPUT_TYPES: readonly QuestionType[] = [
  'text_box',
  'name',
  'email',
  'phone',
  'company_name',
];

const USER_DATA_TYPES: readonly QuestionType[] = ['name', 'email', 'phone', 'company_name'];

/** `isTextInput` (:78-82). */
export function isTextInput(questionType: QuestionType): boolean {
  return TEXT_INPUT_TYPES.includes(questionType);
}

/** `isUserDataFields` (:83-85). */
export function isUserDataField(questionType: QuestionType): boolean {
  return USER_DATA_TYPES.includes(questionType);
}

export interface InputProps {
  readonly type: 'text' | 'email' | 'tel';
  readonly placeholder: string;
}

/** `getInputProps` (:86-95); the placeholders are English like the source. */
export function getInputProps(questionType: QuestionType): InputProps {
  const inputTypes: Partial<Record<QuestionType, InputProps>> = {
    text_box: { type: 'text', placeholder: '' },
    name: { type: 'text', placeholder: 'Full Name' },
    email: { type: 'email', placeholder: 'Email' },
    phone: { type: 'tel', placeholder: 'Phone' },
    company_name: { type: 'text', placeholder: 'Company Name' },
  };
  return inputTypes[questionType] ?? { type: 'text', placeholder: '' };
}

export interface QuestionValidators {
  readonly isValidEmail: (value: string) => boolean;
  readonly isValidPhone: (value: string) => boolean;
}

/** The point_of_sale utils at :5 (static/src/utils.js:178-186). */
export const defaultQuestionValidators: QuestionValidators = {
  isValidEmail: (email) => Boolean(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
  isValidPhone: (value) => /^\+\d{8,18}$/.test(value.replace(/[\s.\-()]/g, '')),
};

export interface QuestionToValidate {
  readonly questionType: QuestionType;
  readonly isMandatoryAnswer: boolean;
}

/**
 * `validateQuestion` (:97-111): a mandatory answer must be non-blank, an empty
 * optional answer is valid, and email/phone use the injected validators.
 */
export function validateQuestion(
  question: QuestionToValidate,
  value: string | null | undefined,
  validators: QuestionValidators = defaultQuestionValidators,
): boolean {
  if (question.isMandatoryAnswer && !value?.trim()) {
    return false;
  }
  if (!value) {
    return true;
  }
  if (question.questionType === 'email') {
    return validators.isValidEmail(value);
  }
  if (question.questionType === 'phone') {
    return validators.isValidPhone(value);
  }
  return true;
}

export interface ValidateAnswersInput {
  readonly questions: EventQuestions;
  readonly globalAnswers: Readonly<Record<number, string>>;
  readonly forms: readonly TicketForm[];
  readonly ticketDetails: TicketDetails;
  readonly validate?: (question: QuestionToValidate, value: string | null | undefined) => boolean;
}

/** `validateAnswers` (:113-122): every global answer and every form answer is valid. */
export function validateAnswers(input: ValidateAnswersInput): boolean {
  const validate = input.validate ?? validateQuestion;
  if (input.questions.global.some((q) => !validate(q, input.globalAnswers[q.id]))) {
    return false;
  }
  return !input.forms.some((form) => {
    const answers = input.ticketDetails[`${form.ticketId}_${form.index}`] || {};
    return input.questions.ticket.some((q) => !validate(q, answers[q.id]?.value));
  });
}

/** `markTouched` (:124-126), returning the new set. */
export function markTouched(touched: ReadonlySet<string>, key: string): ReadonlySet<string> {
  return new Set([...touched, key]);
}

export interface FormRef {
  readonly ticketId: number;
  readonly index: number;
}

/**
 * `getFieldKey` (:128-133). Odoo returns the numeric question id for a global
 * field and a string for a ticket field; the port always returns a string so
 * both can live in the same set.
 */
export function getFieldKey(question: { readonly id: number }, form?: FormRef | null): string {
  if (form?.ticketId) {
    return `${form.ticketId}_${form.index}_${question.id}`;
  }
  return String(question.id);
}

export interface FieldErrorInput {
  readonly question: QuestionToValidate & { readonly id: number };
  readonly form?: FormRef | null;
  readonly touchedFields: ReadonlySet<string>;
  readonly ticketDetails: TicketDetails;
  readonly globalAnswers: Readonly<Record<number, string>>;
  readonly validate?: (question: QuestionToValidate, value: string | null | undefined) => boolean;
}

/** `getFieldErrorClass` (:135-145). The CSS class is Odoo's Bootstrap one. */
export function getFieldErrorClass(input: FieldErrorInput): string {
  const validate = input.validate ?? validateQuestion;
  const key = getFieldKey(input.question, input.form);
  const value = input.form?.ticketId
    ? input.ticketDetails[`${input.form.ticketId}_${input.form.index}`]?.[input.question.id]?.value
    : input.globalAnswers?.[input.question.id];

  if (input.touchedFields.has(key) && !validate(input.question, value)) {
    return 'border border-danger';
  }
  return '';
}
